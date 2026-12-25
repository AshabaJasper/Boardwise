import { useEffect } from 'react'
import { type Square } from 'chess.js'
import { Pause, Play, RotateCcw } from 'lucide-react'
import study from '../content/kh7.json'
import { Stage } from './Stage'
import { PracticeGuide, delayedReply, practiceTrail, lastFact } from './PracticeGuide'
import { cue } from './sound'
import { useDesk } from './desk'
import { Hints } from './Training'
import { aid, obstacle, pieceNames, replay, sideName } from './academy'

const modes = {
  watch: 'Watch',
  black: 'Find Black’s moves',
  white: 'Defend as White',
  explore: 'Explore freely',
}
type Mode = keyof typeof modes
const { fen, branches } = study

export function escape(finish: string[], square: Square) {
  const b = replay(fen, finish)
  const king = b.findPiece({ type: 'k', color: 'w' })[0]
  if (
    !king ||
    Math.abs(king.charCodeAt(0) - square.charCodeAt(0)) > 1 ||
    Math.abs(+king[1] - +square[1]) > 1 ||
    square === king
  )
    return null
  if (b.get(square)?.color === 'w')
    return {
      arrows: [],
      message: 'Your own ' + pieceNames[b.get(square)!.type] + ' occupies ' + square + '.',
    }
  b.remove(king)
  b.remove(square)
  const guards = b.attackers(square, 'b')
  if (!guards.length) return null
  return {
    arrows: guards.map((s) => s + square),
    message:
      square +
      ' is covered by ' +
      guards.map((s) => 'the ' + pieceNames[b.get(s)!.type] + ' on ' + s).join(' and ') +
      '.',
  }
}

export default function Study() {
  const { p, set, review, play, go } = useDesk()
  const t = p.train.study || {},
    branch: number = t.branch ?? 2,
    mode: Mode = t.mode || 'watch'
  const b = branches[branch]
  const moves: string[] = t.moves || [],
    i = moves.length,
    cursor = t.cursor ?? i,
    live = cursor === i
  const current = replay(fen, moves.slice(0, cursor)),
    pos = current.fen(),
    mate = current.isCheckmate()
  const next = b.moves[i],
    black = current.turn() === 'b',
    free = mode === 'explore'
  const auto = mode === 'watch' || (!free && (mode === 'black') !== black)
  const critical =
    !free && (i === 0 || i === 1 || i === b.moves.length - 1 || next?.startsWith('h2') || i === 5)
  const running = live && auto && next && (t.run || (!critical && mode !== 'watch' && !t.paused))
  const save = (v: any) => set({ train: { ...p.train, study: { ...t, mode, branch, ...v } } })
  const start = (br = branch, m = mode) => set({ train: { ...p.train, study: { branch: br, mode: m } } })
  function step(u: string, continuous = false) {
    const line = [...moves, u]
    let chosen = branch
    if (!free && u !== next) {
      chosen = branches.findIndex((x) => line.every((v, j) => x.moves[j] === v))
      if (chosen < 0) {
        cue('retry', p.prefs)
        save({
          attempt: u,
          feedback: 'Legal, outside the three examples. ' + lastFact(replay(pos, [u])),
          arrows: [],
        })
        return
      }
    }
    const route = branches[chosen]
    if (!free && line.length === route.moves.length) cue('complete', p.prefs)
    else if (!auto && !free) cue('success', p.prefs)
    const important =
      line.length === 1 ||
      line.length === 5 ||
      line.length === route.moves.length - 1 ||
      route.moves[line.length]?.startsWith('h2')
    save({
      moves: line,
      cursor: line.length,
      branch: chosen,
      hint: 0,
      arrows: [],
      feedback: '',
      attempt: '',
      square: '',
      run: mode === 'watch' && continuous && !important,
      paused: false,
    })
  }
  useEffect(() => {
    if (!running || mate || free) return
    return delayedReply(() => step(next, true), 1900)
  }, [running, next, mode, branch, i, cursor, mate, t])
  const h =
    !free && !auto && live && !mate && next
      ? aid(pos, next, t.hint || 0, 'Which open line points at the king? Check every possible escape.')
      : null
  const opened = moves.slice(0, cursor).some((u) => u.startsWith('h2'))

  // Only discuss moves already visible. A few source annotations mention
  // a future move, so replace them with a question about the current board.
  const safeNotes: Record<string, string> = {
    '0:2':
      'The king reached h7. Taking the rook instead would let Black block the check and attack the white king at the same time.',
    '1:2': 'White’s king reaches h7 and avoids the trap that follows taking the rook.',
    '0:6': 'The king is on g5. Which lines around it are still open?',
    '0:8': 'White stepped to f6. This example continues the chase, though other wins may be quicker.',
    '0:10': 'White’s king reached e7. Count the squares it can still use.',
    '0:12': 'The king has reached the edge. Which lines are open now?',
    '0:15':
      'Be6 checks along e6–d7–c8. The bishop on h2 covers c7 and b8, the rook seals column d, and the black king guards b7.',
    '1:12': 'The king has returned to h7. Check which squares are already blocked.',
    '2:3':
      'Qxb8 would leave the white king in check from the rook on h1. The bishop moved away and opened the whole column.',
    '2:4': 'The queen on h4 is the only shield between the rook and the king.',
  }
  const tip = !cursor
    ? 'White’s queen on e8 attacks the black king. Black must stop the check. We’re treating the hidden piece on h1 as a black rook.'
    : free
      ? lastFact(current)
      : safeNotes[branch + ':' + cursor] || b.notes[cursor - 1]
  const king = current.findPiece({ type: 'k', color: 'w' })[0]
  const annotated = mate && current.turn() === 'w'
  const onSquare = (s: string) => {
    if (!annotated) return false
    const details = escape(moves.slice(0, cursor), s as Square)
    cue(details ? 'step' : 'retry', p.prefs)
    save({
      arrows: details?.arrows || [],
      feedback: details?.message || 'Choose a square next to the white king.',
      square: s,
    })
    return true
  }

  const focus = t.feedback ? t.arrows?.[0] : h?.arrows[0]
  const trail = t.feedback
    ? practiceTrail(focus || t.attempt, t.square ? 'ready' : 'again', t.square)
    : h?.words
      ? practiceTrail(focus, 'ready', t.hint)
      : practiceTrail(moves[cursor - 1], mate ? 'right' : 'ready', cursor)
  const heading = t.feedback
    ? t.square
      ? 'Test every escape'
      : 'Look again'
    : !live
      ? 'Look back'
      : annotated
        ? 'Test every escape'
        : mate
          ? 'Checkmate'
          : h?.words
            ? 'A hint'
            : auto
              ? 'What would ' + sideName(pos) + ' play?'
              : free
                ? 'Try a different move'
                : current.isCheck()
                  ? 'Make the king safe'
                  : black
                    ? 'Continue the attack'
                    : 'Find the defence in this line'
  return (
    <Stage
      key={mode + branch}
      title="The king’s escape to h7"
      actions={<button onClick={() => go('puzzles', { arenaOpen: true })}>Challenge room</button>}
      subtitle="Personal study · After Qe8+"
      fen={fen}
      moves={moves}
      cursor={cursor}
      flip={mode === 'black'}
      onCursor={(j) => save({ cursor: j, run: false, paused: true, feedback: '', arrows: [], square: '' })}
      locked={!live || !!auto || mate}
      onMove={(u) => step(u)}
      onSquare={onSquare}
      trail={trail}
      onIllegal={(u, r) => {
        cue('retry', p.prefs)
        save({ feedback: r, attempt: '', arrows: obstacle(pos, u) })
      }}
      arrows={
        t.arrows?.length
          ? t.arrows
          : h?.arrows.length
            ? h.arrows
            : !free && opened
              ? ['h1' + (branch === 2 && cursor === 4 ? 'h4' : king)]
              : []
      }
      highlights={t.square ? [t.square] : t.feedback ? [] : h?.highlights}
    >
      <div className="stack bw-practice">
        <label>
          Study line
          <select value={branch} onChange={(e) => start(+e.target.value)}>
            <option value="2">The immediate trap · 3</option>
            <option value="1">The faster mating line · 7</option>
            <option value="0">The longer king chase · 8</option>
          </select>
        </label>
        <label>
          How to play
          <select value={mode} onChange={(e) => start(branch, e.target.value as Mode)}>
            {Object.entries(modes).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <small>
          {free
            ? 'Exploration'
            : 'Black’s moves · ' + Math.ceil(cursor / 2) + ' of ' + Math.ceil(b.moves.length / 2)}{' '}
          · {mate ? 'Checkmate' : sideName(pos) + ' to move'}
        </small>
        <PracticeGuide
          mood={t.feedback && !t.square ? 'again' : mate ? 'right' : 'ready'}
          title={heading}
          text={t.feedback || h?.words || tip}
        />
        {cursor === 1 && branch === 2 && mode === 'watch' && (
          <small>Compare this with the two longer lines. What changes if the king steps away?</small>
        )}
        {!live ? (
          <button
            className="primary"
            onClick={() => save({ cursor: i, feedback: '', arrows: [], square: '' })}
          >
            Return to line
          </button>
        ) : annotated ? (
          <>
            <p>Choose a square next to the white king to see what prevents the escape.</p>
          </>
        ) : mate ? null : auto ? (
          <>
            {critical && <small>Predict the next move before revealing it.</small>}
            <div className="row">
              <button className="primary" onClick={() => step(next)}>
                Show move
              </button>
              <button onClick={() => save({ run: !running, paused: !!running })}>
                {running ? (
                  <>
                    <Pause size={14} /> Pause
                  </>
                ) : (
                  <>
                    <Play size={14} /> Play
                  </>
                )}
              </button>
            </div>
          </>
        ) : h ? (
          <>
            <Hints
              level={t.hint || 0}
              hint={(n) => {
                cue('hint', p.prefs)
                save({ hint: n, feedback: '', attempt: '', arrows: [] })
              }}
            />
            {t.attempt && <button onClick={() => review(fen, [...moves, t.attempt])}>Explore my move</button>}
          </>
        ) : null}
        <div className="row">
          <button onClick={() => start()}>
            <RotateCcw size={14} /> Restart
          </button>
          <button onClick={() => review(fen, moves, cursor)}>Branch here</button>
          {!current.isGameOver() && <button onClick={() => play(pos)}>Play it out</button>}
        </div>
        <small>
          Each sample ends in a verified mate. The count measures Black’s turns in that line. Other replies
          and faster wins may exist.
        </small>
      </div>
    </Stage>
  )
}
