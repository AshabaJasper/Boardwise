import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUp, ArrowUpRight, Lightbulb, RotateCcw, X } from 'lucide-react'
import { replay, pieceNames } from './academy'
import { askChess } from './askChess'
import { coachFact, type Tip } from './coachFacts'
import { useDesk, search, type Position } from './desk'
import { decodeMove } from './Language'
import { challenge } from './coachChallenge'
import { Owl, TutorAudio, useDigits, Verdict, type Mood } from './Feedback'
import { cue } from './sound'
import { traceLine } from './trails'

type Point = { text: string; meaning: string }
type Answer = Tip & { q: string; parts?: Point[]; special?: string; pending?: boolean }
export function useInlineOwl(
  track: Position,
  enabled: boolean,
  marker: string,
  onDigit?: (n: number) => void,
  options?: string[],
) {
  const { ask, p, review } = useDesk()
  const [draft, write] = useState('')
  const [value, set] = useState<Answer>()
  const [answerIndex, mark] = useState(-1)
  const [token, pick] = useState<Point>()
  const [rerun, pulse] = useState(0)
  const [show, expand] = useState(false)
  const searchRef = useRef<AbortController | null>(null)
  const form = useRef<HTMLInputElement>(null)
  const reset = () => {
    searchRef.current?.abort()
    searchRef.current = null
    mark(-1)
    set(undefined)
    pick(undefined)
    expand(false)
    write('')
  }
  useEffect(() => {
    reset()
    return () => searchRef.current?.abort()
  }, [marker, enabled])
  const answer = enabled ? value : undefined
  const last = track.moves.at(-1)
  const board = answer ? replay(track.fen, track.moves) : null
  const recent = board?.history({ verbose: true }).at(-1)
  const quiz =
    board && answer?.special === 'challenge'
      ? challenge(board, ['puzzles', 'study', 'lab'].includes(p.page))
      : undefined
  const selected = quiz?.options[answerIndex]
  const tone: Mood = selected ? (selected.correct ? 'right' : 'again') : 'ready'
  const checkChoice = (index: number) => {
    const opt = quiz?.options[index]
    if (!opt || selected?.correct) return
    cue(opt.correct ? 'success' : 'retry', p.prefs)
    mark(index)
    pulse((k) => k + 1)
  }
  useDigits(quiz && !selected?.correct ? 3 : 0, checkChoice, true)
  const pins = quiz?.options.map((opt, n) => ({
    square: opt.square,
    number: n + 1,
    state: n === answerIndex ? (tone === 'right' ? ('right' as const) : ('again' as const)) : undefined,
  }))
  const onSquare = (s: string) => {
    const n = quiz?.options.findIndex((o) => o.square === s)
    if (n !== undefined && n >= 0) checkChoice(n)
  }
  const traceKey = 'ask-' + rerun
  const startHint = p.page === 'learn' && track.moves.length === 0 && track.fen.startsWith('6k1/8/8/8/3R4/')
  function respond(q: string, info: Omit<Answer, 'q'>) {
    pulse((k) => k + 1)
    pick(undefined)
    expand(false)
    write('')
    mark(-1)
    set({ ...info, q })
  }
  async function send(input: string) {
    const q = input.trim()
    if (!q || !enabled) return
    const optionSet = quiz?.options.map((o) => o.square) || options
    const idx = /^[123]$/.test(q) ? Number(q) - 1 : (optionSet?.indexOf(q.toLowerCase()) ?? -1)
    if (idx >= 0 && (quiz || (!answer && onDigit))) {
      write('')
      expand(false)
      form.current?.blur()
      if (quiz) checkChoice(idx)
      else onDigit?.(idx)
      return
    }
    searchRef.current?.abort()
    ask(track, true)
    cue('step', p.prefs)
    const b = replay(track.fen, track.moves)
    const move = b.history({ verbose: true }).at(-1)
    const a = /^why[?.! ]*$/i.test(q)
      ? coachFact(b, track.attempt ? 'illegal' : 'simple', track.attempt)
      : askChess(b, q, track.attempt)
    if ('action' in a && a.action === 'engine') {
      if (p.page === 'review')
        return respond(q, {
          title: 'What did you expect?',
          text: 'Go back to the board and choose Analysis. Write down your idea first, then compare it with Stockfish.',
        })
      const ctl = new AbortController()
      searchRef.current = ctl
      respond(q, {
        title: 'Checking this board…',
        text: 'Stockfish is comparing legal moves on your device.',
        pending: true,
      })
      try {
        const r = await search(track.fen, track.moves, 13, 1300, 20, ctl.signal)
        if (ctl.signal.aborted) return
        const next = b.move(r.best)
        const insight = coachFact(b, 'changed')
        respond(q, {
          title: 'One idea from Stockfish',
          text:
            'Move the ' +
            pieceNames[next.piece] +
            ' from ' +
            next.from +
            ' to ' +
            next.to +
            '. ' +
            insight.text,
          arrows: [r.best],
          highlights: [next.to],
        })
      } catch {
        if (!ctl.signal.aborted)
          respond(q, { title: 'The search stopped.', text: 'Try asking about a specific piece or move.' })
      }
    } else {
      const parts =
        move && a.title === 'Reading ' + move.san ? decodeMove(move.before, move.lan).parts : undefined
      respond(q, { ...a, parts, special: 'action' in a ? String(a.action) : undefined })
    }
  }
  let arrows = answer?.arrows || [],
    focus = answer?.highlights || [],
    path = arrows.length ? traceLine(arrows[0]) : focus
  if (token && recent && board) {
    const t = token.text
    const dest = token.meaning.includes('start') ? recent.from : recent.to
    arrows = []
    focus = [dest]
    path = [dest]
    if (/^[a-h]$/.test(t)) path = Array.from('12345678', (rank) => t + rank)
    else if (/^[1-8]$/.test(t)) path = Array.from('abcdefgh', (file) => file + t)
    else if (t === '+' || t === '#') {
      const king = board.findPiece({ type: 'k', color: board.turn() })[0]
      focus = [king]
      arrows = board.attackers(king, recent.color).map((s) => s + king)
      path = arrows.flatMap(traceLine)
    } else if (t === 'x' || t.startsWith('O-')) {
      focus = [recent.isEnPassant() ? recent.to[0] + recent.from[1] : recent.to]
      arrows = [recent.lan]
      path = traceLine(recent.lan)
    }
  }
  if (selected && quiz && board) {
    const u = quiz.from ? quiz.from + selected.square : ''
    const fact = u && !selected.correct ? coachFact(board, 'illegal', u) : undefined
    arrows = selected.correct && u ? [u] : fact?.arrows || []
    focus = fact?.highlights || [selected.square]
    path = arrows.length ? traceLine(arrows[0]) : focus
  }
  const overlay = answer
    ? { arrows, highlights: focus, trail: { squares: path, id: traceKey, mood: tone } }
    : undefined
  const back =
    p.page === 'learn'
      ? 'Back to lesson'
      : p.page === 'puzzles'
        ? 'Back to puzzle'
        : p.page === 'lab'
          ? 'Back to calculation'
          : p.page === 'study'
            ? 'Back to study'
            : 'Back to board'
  const page = answer && (
    <section className="owl-response">
      <div className="owl-heading">
        <Owl mood={tone} />
        <h2>Your coach</h2>
        <TutorAudio compact />
      </div>
      <div className="asked">
        <button aria-label={answer.pending ? 'Cancel search' : 'Return to activity'} onClick={reset}>
          <ArrowLeft />
        </button>
        <span>{answer.q}</span>
      </div>
      {quiz ? (
        <div className="challenge">
          <h3>Your turn</h3>
          <p>{quiz.prompt}</p>
          <div className="options">
            {quiz.options.map((o, n) => (
              <button
                key={o.square}
                aria-label={'Option ' + (n + 1) + ', ' + o.square}
                disabled={!!selected?.correct}
                className={n === answerIndex && !o.correct ? 'miss' : ''}
                onClick={() => checkChoice(n)}
              >
                <span>{n + 1}</span>
                {o.square}
              </button>
            ))}
          </div>
          {selected && (
            <Verdict
              key={traceKey}
              right={selected.correct}
              title={selected.correct ? 'You found it!' : 'Try again'}
            >
              {selected.why}
            </Verdict>
          )}
        </div>
      ) : (
        <div key={answer.q} className="coach-answer" aria-live="polite">
          <h3>{answer.title}</h3>
          <p>{answer.text}</p>
        </div>
      )}
      {answer.parts && (
        <div className="read-together">
          <div className="notation-parts" role="group" aria-label="Read this move">
            {answer.parts.map((pt, j) => (
              <button
                key={j}
                aria-pressed={token === pt}
                onClick={() => {
                  pick(token === pt ? undefined : pt)
                  pulse((k) => k + 1)
                  cue('step', p.prefs)
                }}
              >
                {pt.text}
              </button>
            ))}
          </div>
          <p key={token?.text} role="status">
            {token?.meaning || 'Tap a symbol to see what it means.'}
          </p>
        </div>
      )}
      {answer.special === 'explore' && (
        <button onClick={() => review(track.fen, track.moves)}>Explore in Review</button>
      )}
      {!answer.pending && (
        <div className="row">
          <button className="primary" onClick={reset}>
            {back}
            <ArrowLeft />
          </button>
          {!!path.length && (
            <button
              onClick={() => {
                pulse((k) => k + 1)
                cue('step', p.prefs)
              }}
            >
              <RotateCcw />
              Show again
            </button>
          )}
        </div>
      )}
    </section>
  )
  const recentName = (answer || show) && last ? replay(track.fen, track.moves).history().at(-1) : ''
  const samples = [
    track.attempt
      ? 'Why is this illegal?'
      : recentName
        ? 'What does ' + recentName + ' mean?'
        : startHint
          ? 'What does Rd7 mean?'
          : 'How does the king move?',
    last ? 'What changed?' : 'What’s the threat?',
    ...(quiz ? [] : ['Test me']),
  ]
  const input = enabled && (
    <div
      className={'owl-composer' + (show ? ' opened' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          if (show) {
            expand(false)
            form.current?.blur()
          } else reset()
        }
      }}
    >
      {(show || answer) && (
        <div className="suggestions">
          {samples.map((q) => (
            <button key={q} onMouseDown={(e) => e.preventDefault()} onClick={() => void send(q)}>
              {q}
            </button>
          ))}
          {show && !answer && (
            <button type="button" aria-label="Close suggestions" onClick={() => expand(false)}>
              <X />
            </button>
          )}
        </div>
      )}
      <form
        className="question-box"
        onSubmit={(e) => {
          e.preventDefault()
          void send(draft)
        }}
      >
        <input
          ref={form}
          value={draft}
          aria-label="Ask the owl"
          placeholder={answer ? 'Ask another question…' : 'Ask the owl…'}
          onFocus={() => expand(true)}
          onChange={(e) => write(e.target.value)}
          maxLength={220}
        />
        <button title="Ask" aria-label="Ask" disabled={!draft.trim()}>
          <ArrowUp />
        </button>
      </form>
      {show &&
        !answer &&
        ['learn', 'puzzles', 'lab'].includes(p.page) &&
        !p.planning &&
        !p.train[p.page]?.submitted && (
          <small>
            <Lightbulb />
            Help during an exercise counts as practice.
          </small>
        )}
      {answer && (
        <button className="owl-deeper" onClick={() => ask(track)}>
          <ArrowUpRight />
          Open full Coach
        </button>
      )}
    </div>
  )
  return { overlay, page, input, pins, onSquare }
}
