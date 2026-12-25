import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  Crosshair,
  Crown,
  Flag,
  Grid2X2,
  Lightbulb,
  MoveUpRight,
  RotateCcw,
  ShieldCheck,
  ShieldHalf,
  SkipForward,
  Shuffle,
  Swords,
  Trophy,
  Undo2,
} from 'lucide-react'
import { type Square } from 'chess.js'
import { pieceNames, replay } from './academy'
import { locked, useDesk } from './desk'
import { Owl, TutorAudio, Verdict, useDigits } from './Feedback'
import { practiceTrail } from './PracticeGuide'
import { cue } from './sound'
import { Stage } from './Stage'
import {
  assess,
  deck,
  exits,
  exitDiagram,
  fresh,
  kinds,
  location,
  nextCard,
  mixedCard,
  question,
  side,
  solution,
  task,
  type Card,
  type Deck,
  type Kind,
  type Progress,
  type Run,
} from './arenaBank'
import './arena.css'

const packs = {
  trap: {
    title: 'Beat the trap',
    icon: ShieldCheck,
    piece: 'wk',
    label: 'Start here',
    description: 'Read their move and stop the threat.',
  },
  forced: {
    title: 'Only one way out',
    icon: ShieldHalf,
    piece: 'bk',
    label: 'Defence',
    description: 'You’re in check. Find the only legal escape.',
  },
  survive: {
    title: 'Dodge mate',
    icon: Flag,
    piece: 'wn',
    label: 'Defence',
    description: 'Escape check without walking into mate.',
  },
  capture: {
    title: 'Free captures',
    icon: Crosshair,
    piece: 'bb',
    label: 'Vision',
    description: 'Take a piece safely.',
  },
  net: {
    title: 'Close every exit',
    icon: Crown,
    piece: 'wr',
    label: 'Checkmate',
    description: 'Checkmate in one.',
  },
  combo: {
    title: 'Two moves ahead',
    icon: Swords,
    piece: 'bq',
    label: 'Calculation',
    description: 'Predict their reply and finish with mate.',
  },
  personal: {
    title: 'From my games',
    icon: RotateCcw,
    piece: 'wp',
    label: 'Review',
    description: 'Replay the turning points you saved in Review.',
  },
}
const finished = (p: Progress, id: string) => p.marks?.[id] === 'clean' || p.marks?.[id] === 'practice'
function Library({
  packsById,
  progress,
  start,
}: {
  packsById: Deck
  progress: Progress
  start: (kind: Kind | 'mix') => void
}) {
  const { go } = useDesk()
  const all = kinds.flatMap((k) => packsById[k])
  const solved = all.filter((c) => finished(progress, c.id)).length
  const solo = all.filter((c) => progress.marks?.[c.id] === 'clean').length
  const resume = progress.run && !progress.run.done && all.find((c) => c.id === progress.run!.id)
  const personal = packsById.personal.length
  const hasMix = (progress.run?.mixed && !progress.run?.done) || progress.savedMix
  return (
    <section className="arena-lobby" aria-labelledby="arena-title">
      <div className="ar-header">
        <div>
          <h1 id="arena-title">Challenge room</h1>
          <p>Pick a skill or switch it up every round.</p>
        </div>
        <div className="row">
          <button className="primary" onClick={() => start('mix')}>
            <Shuffle size={17} />
            {hasMix ? 'Resume mix' : 'Shuffle skills'}
          </button>
          <button onClick={() => go('puzzles')}>Puzzles</button>
          <button onClick={() => go('study')}>
            <Crown />
            King’s escape
          </button>
        </div>
      </div>
      <div className="ar-score">
        <Owl mood={solved ? 'right' : 'ready'} />
        <div className="ar-tallies">
          <strong>
            {solved} of {all.length} solved
          </strong>
          <progress max={all.length} value={solved} aria-label="Challenges solved" />
        </div>
        <span>
          <Trophy />
          {solo} without help
        </span>
        {resume && !progress.run?.mixed && (
          <button className="primary" onClick={() => start(resume.kind)}>
            Resume · {packs[resume.kind].title}
            <ArrowRight />
          </button>
        )}
      </div>
      <div className="ar-packs">
        {kinds
          .filter((k) => k !== 'personal')
          .map((k) => {
            const { title, label, description, icon: Icon, piece } = packs[k]
            const list = packsById[k]
            const count = list.filter((c) => finished(progress, c.id)).length
            return (
              <button key={k} className={'ar-pack ' + k} aria-label={title} onClick={() => start(k)}>
                <span className="ar-pack-top">
                  <span>
                    <Icon />
                    {label}
                  </span>
                  <span className="ar-art">
                    <img src={'./' + piece + '.svg'} alt="" />
                  </span>
                </span>
                <strong>{title}</strong>
                <span className="ar-text">{description}</span>
                <span className="ar-pack-bottom">
                  {count === list.length && <CircleCheck />}
                  {count} / {list.length} solved <ArrowRight />
                </span>
              </button>
            )
          })}
      </div>
      <button
        className="ar-personal"
        aria-label="From my games"
        onClick={() => (personal ? start('personal') : go('review'))}
      >
        <RotateCcw />
        <span>
          <strong>From my games</strong>
          <small>
            {personal
              ? packs.personal.description
              : 'In Review, choose “Save and retry mistake” to practise it here.'}
          </small>
        </span>
        <b>{personal ? personal + ' saved' : 'Open Review'}</b>
        <ChevronRight />
      </button>
    </section>
  )
}
export function Arena() {
  const { p, set } = useDesk()
  const packsById = useMemo(() => deck(p.retries), [p.retries])
  const progress: Progress = p.arena || {}
  const run = progress.run
  const card = run && packsById[run.kind]?.find((c) => c.id === run.id)
  const [hover, over] = useState('')
  if (locked(p)) return null
  const marks = progress.marks || {}
  const update = (patch: Partial<Progress>) => set({ arena: { ...progress, ...patch } })
  function enter(choice: Run) {
    cue('step', p.prefs)
    over('')
    const saved = { ...progress.saved }
    let savedMix = progress.savedMix
    if (run && !run.done) {
      if (run.mixed) savedMix = run
      else saved[run.kind] = run
    }
    if (choice.mixed) savedMix = undefined
    else delete saved[choice.kind]
    update({ run: choice, lobby: false, saved, savedMix })
  }
  function start(kind: Kind | 'mix') {
    if (kind === 'mix') {
      const prior = run?.mixed && !run.done ? run : progress.savedMix
      if (prior && packsById[prior.kind]?.some((c) => c.id === prior.id)) return enter(prior)
      const draw = mixedCard(packsById, progress)
      return enter({ ...fresh(draw, !!marks[draw.id]), mixed: true })
    }
    const rows = packsById[kind]
    const prior = !run?.mixed && run?.kind === kind ? run : progress.saved?.[kind]
    if (prior && !prior.done && rows.some((c) => c.id === prior.id)) {
      enter(prior)
      return
    }
    const freshCard = nextCard(rows, marks, prior?.id)
    if (freshCard) enter(fresh(freshCard, !!marks[freshCard.id]))
  }
  if (!run || !card || progress.lobby)
    return <Library packsById={packsById} progress={progress} start={start} />
  const rows = packsById[card.kind]
  const mark = marks[card.id]
  function save(next: Run) {
    const result = next.done ? (next.helped ? 'practice' : 'clean') : next.helped ? 'tried' : undefined
    const keep = mark === 'clean' || (mark === 'practice' && result === 'tried')
    update({
      run: next,
      ...(next.done && !run?.done ? { solvedAt: { ...progress.solvedAt, [next.id]: Date.now() } } : {}),
      marks: result && !keep ? { ...marks, [next.id]: result } : marks,
    })
  }
  function advance() {
    const onward = run?.mixed ? mixedCard(packsById, progress) : nextCard(rows, marks, card!.id)
    over('')
    cue('step', p.prefs)
    update({
      run: { ...fresh(onward, !!marks[onward.id] || onward.id === card!.id), mixed: run?.mixed },
      marks: !run!.done && !mark ? { ...marks, [card!.id]: 'tried' } : marks,
    })
  }
  return (
    <Round
      key={card.id}
      {...{ run, card, save, hover, over }}
      number={rows.indexOf(card) + 1}
      total={rows.length}
      menu={() => update({ lobby: true })}
      again={() => enter({ ...fresh(card, true), mixed: run.mixed })}
      next={advance}
    />
  )
}
type RoundProps = {
  run: Run
  card: Card
  save: (next: Run) => void
  hover: string
  over: (sq: string) => void
  number: number
  total: number
  menu: () => void
  again: () => void
  next: () => void
}
function counterResult(board: ReturnType<typeof location>, wrong: string, counter: string) {
  const end = replay(board.fen(), [wrong, counter])
  const m = end.history({ verbose: true }).at(-1)!
  const move =
    'The ' +
    pieceNames[m.piece] +
    (m.captured ? ' took your ' + pieceNames[m.captured] + ' on ' : ' moved to ') +
    m.to +
    '.'
  if (end.isCheckmate()) {
    const guard = end.attackers(m.to, m.color)[0]
    if (guard && end.attackers(end.findPiece({ type: 'k', color: end.turn() })[0], m.color).includes(m.to))
      return move + ' The ' + pieceNames[end.get(guard)!.type] + ' on ' + guard + ' guards it. Checkmate.'
    return move + ' Checkmate. There’s no legal way out.'
  }
  return move
}

function KingExits({
  board,
  flip,
  selected,
  reason,
  tap,
}: {
  board: ReturnType<typeof location>
  flip: boolean
  selected?: Square
  reason?: string
  tap: (square: Square) => void
}) {
  const king = board.findPiece({ type: 'k', color: board.turn() })[0]
  const { squares, columns } = exitDiagram(king, flip)
  return (
    <div className="ar-exits">
      <div
        className="ar-map"
        role="group"
        aria-label="Squares around the king"
        style={{ gridTemplateColumns: 'repeat(' + columns + ',1fr)' }}
      >
        {squares.map((s) => {
          const tone = board.squareColor(s)
          return s === king ? (
            <span key={s} data-tone={tone}>
              <img src={'./' + board.turn() + 'k.svg'} alt={side(board.turn()) + ' king on ' + king} />
            </span>
          ) : (
            <button key={s} data-tone={tone} aria-pressed={s === selected} onClick={() => tap(s)}>
              {s}
            </button>
          )
        })}
      </div>
      <div>
        <strong>Why can’t the king escape?</strong>
        <p aria-live="polite">{reason || 'Tap a square to see what stops the king.'}</p>
      </div>
    </div>
  )
}

function Round({ run, card, save, hover, over, number, total, menu, again, next }: RoundProps) {
  const { p, play, review } = useDesk()
  const { kind, scene } = card
  const { moves, wrong, hint = 0, picked, counter, show, done } = run
  const pack = packs[kind]
  const initial = useMemo(() => location(card), [card])
  const board = useMemo(() => (moves.length ? location(card, moves) : initial), [card, moves, initial])
  const q = useMemo(() => (done ? undefined : question(card, moves, board)), [card, moves, done, board])
  const scanning = !!q && picked !== q.answer
  const waiting = !!wrong && !!show && !!counter
  // Show the learner's attempt first so the opponent's reply has a visible cause.
  const [previewing, preview] = useState(false)
  useEffect(() => {
    if (!previewing) return
    const id = window.setTimeout(() => preview(false), 700)
    return () => window.clearTimeout(id)
  }, [previewing])
  const displayed = useMemo(
    () => [...card.setup, ...moves, ...(waiting ? [wrong!, ...(previewing ? [] : [counter!])] : [])],
    [card, moves, waiting, wrong, previewing, counter],
  )
  const mate = !!done && board.isCheckmate()
  const doors = useMemo(() => (mate ? exits(board) : []), [mate, board])
  const checking = doors.find((d) => d.square === run.inspect)
  const suggestions = useMemo(
    () => (done || hint < 2 || scanning ? '' : solution(card, moves)),
    [card, moves, done, hint, scanning],
  )
  const { goal, hint: clue } = task(card, moves)
  const header = scene?.title || pack.title
  const retry = () => {
    preview(false)
    save({ ...run, note: undefined, wrong: undefined, show: false, counter: undefined, hint: 0 })
  }
  function pick(n: number) {
    if (!scanning || !q || !q.options[n]) return
    const square = q.options[n]
    const good = square === q.answer
    cue(good ? 'success' : 'retry', p.prefs)
    over('')
    if (good && q.reply) {
      save({ ...run, moves: [...moves, q.reply], hint: 0, picked: undefined, note: undefined })
    } else save({ ...run, picked: square, helped: !!run.helped || !good, note: q.notes[n], hint: 0 })
  }
  useDigits(scanning ? 3 : 0, pick)
  function move(u: string, helped = false) {
    if (scanning || waiting || done) return
    const verdict = assess(card, moves, u)
    const assist = !!run.helped || helped || !verdict.right
    if (!verdict.right) {
      cue('retry', p.prefs)
      save({
        ...run,
        wrong: u,
        counter: verdict.counter,
        show: false,
        note: verdict.note,
        helped: true,
        hint: 0,
      })
      return
    }
    const end =
      moves.length === 2 || !(kind === 'combo' || (kind === 'personal' && card.line.length > 1)) || newMate(u)
    cue(end ? 'complete' : 'success', p.prefs)
    save({ ...fresh(card, assist), moves: [...moves, u], note: verdict.note, done: end })
  }
  function newMate(u: string) {
    return replay(board.fen(), [u]).isCheckmate()
  }
  function tap(square: string) {
    if (waiting) return true
    if (done) {
      if (doors.some((d) => d.square === square)) {
        cue('step', p.prefs)
        save({ ...run, inspect: square as Square })
      }
      return true
    }
    if (!scanning || !q) return false
    pick(q.options.indexOf(square as Square))
    return true
  }
  function help() {
    if (hint >= 2) {
      if (scanning && q) pick(q.options.indexOf(q.answer))
      else if (suggestions) move(suggestions, true)
      return
    }
    cue('hint', p.prefs)
    save({
      ...run,
      helped: true,
      hint: hint + 1,
      note: undefined,
      wrong: undefined,
      counter: undefined,
      show: false,
      picked: scanning ? undefined : picked,
    })
  }
  const hintText =
    hint === 1
      ? scanning
        ? q!.hint
        : clue
      : scanning
        ? 'Look at the highlighted square.'
        : suggestions
          ? 'Move the ' +
            pieceNames[board.get(suggestions.slice(0, 2) as Square)!.type] +
            ' from ' +
            suggestions.slice(0, 2) +
            ' to ' +
            suggestions.slice(2, 4) +
            (suggestions.length === 5
              ? ' and promote to a ' + pieceNames[suggestions[4] as 'q' | 'n' | 'b' | 'r']
              : '') +
            '.'
          : ''
  const pins = scanning
    ? q?.options.map((square, n) => ({
        square,
        number: n + 1,
        state: square === picked ? ('again' as const) : undefined,
      }))
    : undefined
  const marks = checking
    ? [checking.square]
    : mate
      ? doors.map((d) => d.square)
      : scanning && hint === 2
        ? [q!.answer]
        : []
  const path = checking
    ? checking.arrow
    : waiting
      ? previewing
        ? wrong
        : counter
      : wrong || (!scanning && hint === 2 ? suggestions : done || moves.length ? moves.at(-1) : undefined)
  const firstLabel = q?.reply
    ? 'Predict their reply'
    : scanning
      ? 'Spot the danger'
      : moves.length === 2
        ? 'Finish it'
        : 'Your move'
  const steps =
    kind === 'combo' || (kind === 'personal' && card.line.length > 1)
      ? ['Attack', 'Predict', 'Finish']
      : q || ['forced', 'survive', 'trap', 'capture'].includes(kind)
        ? ['Spot it', 'Play it']
        : kind === 'personal'
          ? ['Recall']
          : ['Checkmate']
  const phase = done
    ? steps.length
    : steps.length === 3
      ? moves.length
      : !scanning && steps.length === 2
        ? 1
        : 0
  const heading = waiting
    ? previewing
      ? 'Your attempt'
      : 'Their reply'
    : done
      ? mate
        ? 'Checkmate!'
        : 'You found it!'
      : scanning && kind === 'capture'
        ? 'Spot the target'
        : firstLabel
  const feedback = waiting && !previewing ? counterResult(board, wrong, counter) : run.note
  return (
    <Stage
      title={header}
      subtitle={
        run.mixed
          ? 'Mixed skills · ' + pack.label
          : pack.title === header
            ? 'Challenge ' + number + ' of ' + total
            : pack.title + ' · ' + number + ' of ' + total
      }
      fen={card.fen}
      moves={displayed}
      flip={initial.turn() === 'b'}
      locked={waiting || done || scanning}
      choiceMode={scanning || done}
      pins={pins}
      optionSquares={scanning ? q?.options : undefined}
      onDigit={pick}
      onSquare={tap}
      onMove={move}
      onHoverSquare={over}
      hoverSquare={hover}
      highlights={marks}
      arrows={path ? [path] : []}
      trail={practiceTrail(path, wrong ? 'again' : done ? 'right' : 'ready', run.inspect)}
      onIllegal={(u, reason) => {
        cue('retry', p.prefs)
        save({ ...run, wrong: u, note: reason, helped: true, counter: undefined, hint: 0 })
      }}
      panelView={[picked, moves.length, wrong, show, done].join('|')}
      actions={
        <button onClick={menu}>
          <Grid2X2 />
          All challenges
        </button>
      }
    >
      <div className="ar-round">
        <div className="ar-heading">
          <Owl mood={wrong || (scanning && picked) ? 'again' : done || picked ? 'right' : 'ready'} />
          <div>
            <small>
              {done
                ? run.helped
                  ? 'Practice complete'
                  : 'Solved without help'
                : 'Play as ' + side(initial.turn())}
            </small>
            <h2>{heading}</h2>
          </div>
          <TutorAudio compact />
        </div>
        {steps.length > 1 && (
          <div className="ar-steps" aria-label="Challenge progress">
            {steps.map((step, n) => (
              <span key={step} className={n < phase ? 'passed' : n === phase ? 'current' : ''}>
                {n < phase && <CircleCheck />}
                {step}
              </span>
            ))}
          </div>
        )}
        {done ? (
          <div className="ar-finish">
            {!mate && feedback && <p role="status">{feedback}</p>}
            <div className="ar-advance">
              <button className="primary" onClick={next}>
                {total === 1 ? 'Play again' : 'Next challenge'}
                <ArrowRight />
              </button>
              {total > 1 && (
                <button onClick={again}>
                  <RotateCcw />
                  Retry
                </button>
              )}
            </div>
            {mate && (
              <KingExits
                board={board}
                flip={initial.turn() === 'b'}
                selected={run.inspect}
                reason={checking?.reason}
                tap={tap}
              />
            )}
            <div className="row">
              <button className="link" onClick={() => review(card.fen, displayed, displayed.length)}>
                <MoveUpRight />
                Explore in Review
              </button>
              {!board.isGameOver() && (
                <button className="link" onClick={() => play(board.fen())}>
                  Play it out
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {scanning && q ? (
              <div className="challenge ar-pick">
                <h3>{q.question}</h3>
                <div className="options">
                  {q.options.map((s, n) => (
                    <button
                      key={s}
                      className={picked === s ? 'miss' : hover === s ? 'paired' : ''}
                      onClick={() => pick(n)}
                      onPointerEnter={() => over(s)}
                      onPointerLeave={() => over('')}
                      aria-label={'Option ' + (n + 1) + ', ' + s}
                    >
                      <span>{n + 1}</span>
                      {s}
                    </button>
                  ))}
                </div>
                {picked && feedback && (
                  <Verdict title="Try again" right={false}>
                    {feedback}
                  </Verdict>
                )}
              </div>
            ) : waiting ? (
              <div className="ar-counter">
                <Verdict title={previewing ? 'Watch what changes.' : 'Try another move.'} right={false}>
                  {feedback}
                </Verdict>
                <button className="primary" onClick={retry}>
                  <Undo2 />
                  Try again
                </button>
              </div>
            ) : (
              <>
                {!wrong && picked && feedback && (
                  <p className="ar-confirm" role="status">
                    <CircleCheck aria-hidden />
                    {feedback}
                  </p>
                )}
                <h3 className="ar-goal">{goal}</h3>
                {wrong && (
                  <Verdict title="Look again" right={false}>
                    {feedback}
                  </Verdict>
                )}
                {wrong && counter && (
                  <button
                    onClick={() => {
                      preview(
                        p.prefs.motion !== false &&
                          !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
                      )
                      save({ ...run, show: true })
                    }}
                  >
                    Show reply
                    <ArrowRight />
                  </button>
                )}
              </>
            )}
            {!waiting && (
              <>
                {hint > 0 && (
                  <p className="ar-clue">
                    <Lightbulb />
                    {hintText}
                  </p>
                )}
                <div className="ar-tools">
                  <button onClick={help}>
                    <Lightbulb />
                    {hint === 0
                      ? 'Hint'
                      : hint === 1
                        ? scanning
                          ? 'Show square'
                          : 'Show arrow'
                        : 'Play answer'}
                  </button>
                  <button className="link" onClick={next}>
                    <SkipForward />
                    Skip
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Stage>
  )
}
