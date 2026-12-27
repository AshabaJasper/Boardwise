import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronRight,
  Eye,
  Lightbulb,
  PlayCircle,
  RotateCcw,
  Star,
  Target,
} from 'lucide-react'
import { Stage } from './Stage'
import { Burst, Owl, TutorAudio } from './Feedback'
import { search, useDesk } from './desk'
import { useGuideOpen } from './guide/Help'
import { apply, names, replay } from './match'
import { cue } from './sound'
import { traceLine } from './trails'
import { alternative, type Finding } from './analysis'
import { scanGame, reviewTurns, checkRetry, comparable } from './reviewCoach'
import { story, moveLabel, describeMove } from './reviewStory'
import { reviewFrame, type Phase, type Trial } from './reviewFrame'
import './owl-review.css'

import type { Game } from './match'
import { rememberGame, type GameCache } from './personalPlan'
type Source = { game?: Game; fen: string; moves: string[]; side: Color; exit: () => void }
type Result = { uci: string; helped: boolean }
type Snapshot = { report: Finding[]; results: Record<number, Result>; at: number }

export function ReviewButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="or-start" aria-label={label} onClick={onClick}>
      <Owl />
      <span>
        <strong>{label}</strong>
        <small>Find turning points · Try again</small>
      </span>
      <ChevronRight />
    </button>
  )
}

export function OwlReview(source: Source) {
  const [side, choose] = useState(source.side)
  const [cache, remember] = useState<Partial<Record<Color, Snapshot>>>({})
  return (
    <Session
      key={side}
      {...source}
      side={side}
      saved={cache[side]}
      choose={(next, state) => {
        if (next === side) return
        if (state) remember((prev) => ({ ...prev, [side]: state }))
        choose(next)
      }}
    />
  )
}

// Keep the scan, attempts and temporary arrows outside the saved study. Every
// explanation and retry starts on the exact position from the recorded line.
function Session({
  game,
  fen,
  moves,
  side,
  exit,
  choose,
  saved,
}: Source & { choose: (c: Color, state?: Snapshot) => void; saved?: Snapshot }) {
  const { p, set } = useDesk()
  const guideOpen = useGuideOpen()
  const [report, finish] = useState<Finding[] | undefined>(() => {
    if (saved) return saved.report
    if (!game?.result || side !== game.side) return
    const entry = (p.owlCache as GameCache | undefined)?.find((c) => c.id === game.id)
    // A transferred turn carries the original search. Keep its exact move
    // and reply even if this device could search to a different depth.
    try {
      if (
        entry?.moments?.length &&
        entry.moments.every(
          (f) =>
            f.side === side &&
            game.moves[f.i] === f.move &&
            comparable(f) &&
            replay(game.fen, game.moves, f.i).board.fen() === f.fen,
        )
      )
        return entry.moments
    } catch {
      // An edited backup may have a stale entry. Scan the game again.
    }
  })
  const [progress, update] = useState([
    0,
    report ? Math.floor((moves.length + (fen.split(' ')[1] === side ? 1 : 0)) / 2) : 0,
  ])
  const [error, fail] = useState(false)
  const [run, rescan] = useState(0)
  const [at, pick] = useState(saved?.at ?? 0)
  const [phase, show] = useState<Phase>('played')
  const [trial, attempt] = useState<Trial>()
  const [hint, help] = useState(0)
  const [results, record] = useState<Record<number, Result>>(saved?.results ?? {})
  const [recap, summarise] = useState(false)
  const request = useRef<AbortController | null>(null)
  const turns = useMemo(() => reviewTurns(report || []), [report])
  const f = turns[at]
  const [original, compare] = useState(false)
  const frame = useMemo(
    () => f && reviewFrame(f, moves, original ? 'played' : phase, hint, trial),
    [f, moves, phase, hint, trial, original],
  )
  const [checked, total] = progress
  const phaseName = error ? 'error' : !report ? 'scan' : !f ? 'clean' : recap ? 'summary' : phase
  const success = phase === 'solved'
  const reliable = report?.filter((r) => !r.actual || comparable(r))
  const matched = reliable?.filter(
    (r) => r.candidate && r.candidate.best === r.move && r.candidate.depth >= 6,
  )
  const highlight = matched?.find((r) => r.candidate?.pv.length === 1) || matched?.at(-1)
  const done = Object.keys(results).length

  useEffect(() => {
    if (guideOpen || report) return
    const scan = new AbortController()
    scanGame(search, fen, moves, side, scan.signal, (n, max) => update([n, max]))
      .then((rows) => {
        if (scan.signal.aborted) return
        finish(rows)
        if (
          game?.result &&
          game.side === side &&
          !p.owlCache?.some((c: { id: string }) => c.id === game.id)
        ) {
          set((prev: any) => rememberGame(prev, game, rows))
        }
      })
      .catch(() => {
        if (!scan.signal.aborted) fail(true)
      })
    return () => scan.abort()
  }, [game, fen, moves, side, run, guideOpen, report, set])
  useEffect(() => () => request.current?.abort(), [])

  function visit(i: number, next: Phase = 'played') {
    request.current?.abort()
    compare(false)
    pick(i)
    help(0)
    attempt(undefined)
    show(next)
    summarise(false)
  }

  async function tryMove(uci: string) {
    if (phase !== 'retry') return
    request.current?.abort()
    const task = (request.current = new AbortController())
    attempt({ uci })
    show('checking')
    try {
      const result = await checkRetry(search, fen, moves, f, uci, task.signal)
      if (task.signal.aborted) return
      attempt({ uci, reply: result.reply })
      show(result.kind)
      if (result.kind === 'solved') {
        record((old) => ({ ...old, [at]: { uci, helped: hint > 0 } }))
        cue('success', p.prefs)
      } else if (result.kind === 'again') cue('retry', p.prefs)
    } catch {
      if (!task.signal.aborted) show('uncertain')
    }
  }

  const reply = f?.actual?.pv[1]
  const candidate = f?.candidate?.best
  const played = phase === 'played'
  const retry = phase === 'retry'
  const preview = phase === 'reply'
  const afterReply = phase === 'consequence'
  const solved = success && !original
  const start = f?.fen || highlight?.fen || fen
  const arrows = frame?.arrows ?? (highlight?.move ? [highlight.move] : [])
  const highlights =
    retry && hint === 1 ? [candidate!.slice(0, 2)] : arrows.flatMap((m) => [m.slice(0, 2), m.slice(2, 4)])
  const mood =
    solved || (!f && highlight)
      ? 'right'
      : phase === 'again' || preview || afterReply || original || (played && !!f)
        ? 'again'
        : 'ready'
  const stage = phase === 'solved' ? 3 : played ? 0 : preview || afterReply ? 1 : 2
  const actualReply = !!reply && moves[f.i + 1] === reply
  const number = (row: Finding) => parseInt(row.num)
  const bookmark = f && p.retries.some((item: { fen: string }) => item.fen === f.fen)
  function save() {
    const puzzle = alternative(f)
    if (!puzzle || bookmark) return
    // A saved alternative is a one-move exercise. Never append the engine’s
    // continuation for another move to the learner’s successful retry.
    const answer = results[at]?.uci
    const moves = answer && answer !== candidate ? [answer] : puzzle.moves
    const item = { ...puzzle, moves, id: crypto.randomUUID() }
    set((prev: any) => ({ retries: [...prev.retries, item] }))
    cue('step', p.prefs)
  }

  const canAdvance = at < turns.length - 1
  function next() {
    if (canAdvance) visit(at + 1)
    else {
      cue('complete', p.prefs)
      compare(false)
      summarise(true)
    }
  }

  const restart = (
    <button onClick={() => visit(at)}>
      <RotateCcw />
      Replay move
    </button>
  )
  const retryButton = (
    <button
      className="primary"
      onClick={() => {
        attempt(undefined)
        show('retry')
      }}
    >
      <Target />
      Try again
    </button>
  )
  const advance = (
    <button className="primary" onClick={next}>
      {canAdvance ? 'Next moment' : 'Finish review'}
      <ArrowRight />
    </button>
  )

  return (
    <Stage
      title="Game review"
      subtitle={
        report
          ? names[side] + ' · ' + total + ' ' + (total === 1 ? 'turn' : 'turns')
          : 'Checking ' + names[side] + '’s moves'
      }
      actions={
        <button onClick={exit}>
          <ArrowLeft />
          Back to moves
        </button>
      }
      fen={start}
      moves={frame?.moves}
      flip={side === 'b'}
      inlineAsk
      isLesson
      hideMoves
      panelView={at + '-' + phaseName + '-' + hint}
      locked={!retry || recap}
      onMove={tryMove}
      arrows={arrows}
      highlights={highlights}
      lessonMove={retry && hint === 2 ? candidate : undefined}
      trail={
        arrows.length
          ? { squares: arrows.flatMap(traceLine), mood, id: phaseName + '-' + at + original }
          : undefined
      }
    >
      <div className="owl-review" data-phase={phaseName}>
        <div className="or-top">
          <div className="or-side" role="group" aria-label="Whose moves to review">
            {(['w', 'b'] as const).map((c) => (
              <button
                key={c}
                aria-label={'Review ' + names[c]}
                aria-pressed={c === side}
                onClick={() => choose(c, report ? { report, results, at } : undefined)}
              >
                <img src={'./' + c + 'p.svg'} alt="" />
                {names[c]}
              </button>
            ))}
          </div>
          <TutorAudio compact />
        </div>
        {error ? (
          <div className="or-summary" role="alert">
            <Owl mood="again" />
            <h2>Review interrupted</h2>
            <p>Your game is safe. Try checking it again.</p>
            <button
              className="primary"
              onClick={() => {
                fail(false)
                rescan(run + 1)
              }}
            >
              <RotateCcw />
              Check again
            </button>
          </div>
        ) : !report ? (
          <div className="or-summary" role="status">
            <Owl />
            <h2>Finding turning points</h2>
            <progress max={total || 1} value={checked} />
            <strong>
              {checked} of {total} moves checked
            </strong>
            <small>Stockfish runs on this device.</small>
            <button onClick={exit}>Cancel review</button>
          </div>
        ) : !f ? (
          <div className="or-summary" role="status">
            <Owl mood={highlight ? 'right' : 'ready'} />
            <h2>
              {!total
                ? 'No moves for ' + names[side]
                : reliable?.length
                  ? 'No clear mistakes found'
                  : 'Not enough analysis yet'}
            </h2>
            {highlight ? (
              <>
                <small>Stockfish also chose this move</small>
                <MoveTile
                  fen={highlight.fen}
                  uci={highlight.move!}
                  kind="win"
                  label={'Move ' + number(highlight)}
                />
                <p>{describeMove(highlight.fen, highlight.move!)}</p>
              </>
            ) : (
              <p>
                {total
                  ? 'A quick check can miss a move. You can explore each turn in Analysis.'
                  : 'Try the other colour or open another game.'}
              </p>
            )}
            {reliable && reliable.length < total && (
              <small>
                Skipped {total - reliable.length} of {total} moves with uncertain scores.
              </small>
            )}
            <button className="primary" onClick={exit}>
              Explore game
              <ArrowRight />
            </button>
          </div>
        ) : recap ? (
          <div className="or-summary">
            <span className="or-celebrate">
              <Owl mood={done ? 'right' : 'ready'} />
              {done > 0 && <Burst />}
            </span>
            <small>{done === turns.length ? 'Review complete' : 'Turning points'}</small>
            <h2>
              {done} of {turns.length} solved
            </h2>
            <div className="or-recap-list">
              {turns.map((row, index) => (
                <button key={row.i} onClick={() => visit(index, 'retry')}>
                  {results[index] ? <Check /> : <RotateCcw />}
                  <span>
                    <strong>Move {number(row)}</strong>
                    <small>
                      {results[index]
                        ? moveLabel(row.fen, results[index].uci) +
                          (results[index].helped ? ' · With help' : '')
                        : 'Try this position'}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
            <p>{story([...turns].sort((a, b) => b.significance - a.significance)[0]).takeaway}</p>
            <button className="primary" onClick={exit}>
              Explore game
              <ArrowRight />
            </button>
          </div>
        ) : (
          <>
            {turns.length > 1 && (
              <div className="or-progress" role="group" aria-label="Turning points">
                {turns.map((row, index) => (
                  <button
                    key={row.i}
                    aria-label={'Move ' + number(row)}
                    aria-current={at === index ? 'step' : undefined}
                    onClick={() => visit(index)}
                  >
                    {results[index] && <Check />} Move {number(row)}
                  </button>
                ))}
              </div>
            )}
            <div className="or-track" aria-label="Review steps">
              {['Your move', 'Reply', 'Retry'].map((label, i) => (
                <span key={label} className={stage > i ? 'finished' : stage === i ? 'now' : ''}>
                  {stage > i && <Check />}
                  {label}
                </span>
              ))}
            </div>
            <div className="or-coach" role="status" aria-live="polite" key={phaseName}>
              <span className="or-celebrate">
                <Owl mood={solved ? 'right' : phase === 'again' ? 'again' : 'ready'} />
                {solved && <Burst />}
              </span>
              <div>
                <small>
                  Move {number(f)} ·{' '}
                  {played || original
                    ? 'In your game'
                    : preview || afterReply
                      ? actualReply
                        ? 'In your game'
                        : 'Possible reply'
                      : success
                        ? 'Good move'
                        : retry
                          ? 'Your turn'
                          : 'Your attempt'}
                </small>
                <h2>{frame.heading}</h2>
              </div>
            </div>
            {frame.tile && <MoveTile {...frame.tile} />}
            <p className="or-message">{frame.message}</p>
            {success && (
              <div className="or-compare" role="group" aria-label="Compare moves">
                <button aria-pressed={original} onClick={() => compare(true)}>
                  Original
                </button>
                <button aria-pressed={!original} onClick={() => compare(false)}>
                  Your retry
                </button>
              </div>
            )}
            <div className="or-actions">
              {played ? (
                reply ? (
                  <button className="primary" onClick={() => show('reply')}>
                    See the reply
                    <ArrowRight />
                  </button>
                ) : (
                  retryButton
                )
              ) : preview || afterReply ? (
                <>
                  {retryButton}
                  {preview && (
                    <button onClick={() => show('consequence')}>
                      <PlayCircle />
                      Watch reply
                    </button>
                  )}
                </>
              ) : retry ? (
                <>
                  {!hint && (
                    <button
                      onClick={() => {
                        help(1)
                        cue('hint', p.prefs)
                      }}
                    >
                      <Lightbulb />
                      Hint
                    </button>
                  )}
                  {hint < 2 && (
                    <button
                      onClick={() => {
                        help(2)
                        cue('hint', p.prefs)
                      }}
                    >
                      <Eye />
                      Show move
                    </button>
                  )}
                </>
              ) : success ? (
                advance
              ) : phase === 'checking' ? (
                <button onClick={() => visit(at, 'retry')}>Cancel</button>
              ) : (
                retryButton
              )}
            </div>
            {success && (
              <div className="or-lesson">
                <Star />
                <span>{story(f).takeaway}</span>
              </div>
            )}
            <div className="or-links">
              {!played && phase !== 'checking' && restart}
              {phase !== 'checking' && (
                <button disabled={bookmark} onClick={save}>
                  {bookmark ? (
                    <>
                      <BookmarkCheck />
                      Saved to Puzzles
                    </>
                  ) : (
                    <>
                      <Bookmark />
                      Save to Puzzles
                    </>
                  )}
                </button>
              )}
            </div>
            {bookmark && <small className="or-saved">Find this in Puzzles → Filters → From Review.</small>}
            {played && turns.length > 1 && (
              <button className="link" onClick={() => summarise(true)}>
                See all moments
              </button>
            )}
          </>
        )}
      </div>
    </Stage>
  )
}

function MoveTile({ fen, uci, label, kind }: { fen: string; uci: string; label: string; kind: string }) {
  const board = new Chess(fen)
  const move = apply(board, uci)
  return (
    <div className={'or-move ' + kind}>
      <img src={'./' + move.color + move.piece + '.svg'} alt="" />
      <div>
        <small>{label}</small>
        <strong>{moveLabel(fen, uci)}</strong>
      </div>
      <span>{move.san}</span>
    </div>
  )
}
