import { useMemo, useRef, useEffect, useState } from 'react'
import { type Square, Chess } from 'chess.js'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Share2,
  Lightbulb,
  X,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  MousePointerClick,
} from 'lucide-react'
import { Stage } from './Stage'
import { useDesk, search, type SearchResult, type Position, type Reply } from './desk'
import { replay, pieceNames } from './academy'
import { coachFact, type Tip } from './coachFacts'
import { challenge } from './coachChallenge'
import { askChess } from './askChess'
import { Owl, TutorAudio, Verdict, useDigits, type Mood } from './Feedback'
import Share, { score } from './Share'
import { traceLine } from './trails'
import { decodeMove } from './Language'

type Answer = Tip & { move?: string; question?: string }
type Guess = { square: string; correct: boolean; why: string; move?: string }
const empty: string[] = []
const rookRow = '6k1/3R4/8/8/8/8/8/6K1 b'
function opening(b: Chess, attempt?: string): Answer {
  if (attempt) return coachFact(b, 'illegal', attempt)
  if (b.fen().startsWith('6k1/5p2/8/8/8/5R2/8/7K b') && b.history().at(-1) === 'Rxf3') {
    return {
      title: 'Your rook took the knight.',
      text: 'The rook went across row 3 and landed on f3. The knight came off the board. That’s what the x in Rxf3 means.',
      arrows: ['b3f3'],
    }
  }
  if (b.history().at(-1) === 'Bxh6' && b.fen().startsWith('4k3/8/7B/8/8/8/4P3/4K3 b')) {
    return {
      title: 'Your bishop stayed on one colour.',
      text: 'From c1 to h6, it slid corner to corner. That’s a diagonal. The x means it took the pawn on h6.',
      arrows: ['c1h6'],
    }
  }
  if (b.fen().startsWith(rookRow))
    return {
      title: 'Your rook guards row 7.',
      text: 'Black’s king is safe on g8. It can’t step down onto the row your rook controls.',
    }
  return coachFact(b, 'changed')
}

export default function Coach() {
  const { p, current, go, review } = useDesk()
  const original: Position = p.position || current.current
  const [line, show] = useState(original)
  const [index, seek] = useState(original.moves.length)
  const [page, tab] = useState<'Coach' | 'Share' | 'Reply'>('Coach')
  const [mode, setMode] = useState<'quiz' | 'answer' | 'free'>(original.attempt ? 'answer' : 'quiz')
  const [responses, setResponses] = useState<Answer[]>([])
  const [draft, write] = useState('')
  const [more, expand] = useState(false)
  const [hint, setHint] = useState(false)
  const [token, setToken] = useState(-1)
  const [guess, pick] = useState<Guess>()
  const [hover, over] = useState('')
  const [pulse, restart] = useState(0)
  const [attempt, tried] = useState(original.attempt)
  const [result, evidence] = useState<SearchResult>()
  const [busy, mark] = useState(false)
  const [reply, accept] = useState<Reply>()
  const [deep, setDeep] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const history = useMemo(() => line.moves.slice(0, index), [line, index])
  const b = useMemo(() => replay(line.fen, history), [line.fen, history])
  const fen = b.fen(),
    recent = useMemo(() => b.history({ verbose: true }).at(-1), [b])
  const afterRook = fen.startsWith(rookRow)
  const question = useMemo(
    () => challenge(b, ['lab', 'puzzles', 'study'].includes(p.returnPage)),
    [b, p.returnPage],
  )
  const base = useMemo(() => opening(b, attempt), [b, attempt])
  const tip = responses.at(-1) || base
  const reading = !!recent && tip.title === 'Reading ' + recent.san
  const parts = useMemo(
    () => (reading && recent ? decodeMove(recent.before, recent.lan).parts : []),
    [recent, reading],
  )
  const symbol = parts[token]
  const quiz = page === 'Coach' && mode === 'quiz'
  const changed = line !== original || index !== original.moves.length || attempt !== original.attempt
  const mood: Mood = guess
    ? guess.correct
      ? 'right'
      : 'again'
    : attempt && (!responses.length || mode === 'free')
      ? 'again'
      : 'ready'
  const correct = guess?.correct
  const rolling = quiz && !correct
  function cancel() {
    pending.current?.abort()
    pending.current = null
    mark(false)
  }
  useEffect(() => () => pending.current?.abort(), [])
  function resetRound() {
    setHint(false)
    setToken(-1)
    pick(undefined)
    over('')
    expand(false)
    restart((n) => n + 1)
  }
  function jump(value: number, next = line, view: 'quiz' | 'free' = 'quiz') {
    cancel()
    show(next)
    seek(value)
    evidence(undefined)
    tried(next === original && value === original.moves.length ? original.attempt : undefined)
    setResponses([])
    resetRound()
    setMode(view)
  }
  function restore() {
    jump(original.moves.length, original)
    tab('Coach')
    if (original.attempt) setMode('answer')
  }
  function respond(a: Answer, view: 'answer' | 'free' = 'answer') {
    cancel()
    resetRound()
    setMode(view)
    tab('Coach')
    setResponses((s) => [...s.slice(-11), a])
  }
  function branch(u: string) {
    const demo = new Chess(fen)
    try {
      demo.move(u)
    } catch {
      return
    }
    jump(index + 1, { ...line, moves: [...history, u] }, 'free')
    tab('Coach')
  }
  function illegal(u: string) {
    tried(u)
    respond(coachFact(b, 'illegal', u), 'free')
  }
  function askWhy() {
    if (guess) {
      const u = question.from && question.from + guess.square
      if (u && !guess.correct) respond({ ...coachFact(b, 'illegal', u), question: 'Why can’t I go there?' })
      else
        respond({
          title: guess.correct ? 'That square works.' : 'Check the square.',
          text: guess.why,
          question: 'Why?',
          highlights: [guess.square],
          arrows: guess.move ? [guess.move] : [],
        })
    } else if (recent?.san === 'Rxf3' && fen.startsWith('6k1/5p2/8/8/8/5R2/8/7K b')) {
      respond({
        title: 'The path was clear.',
        text: 'There was nothing on c3, d3 or e3. Your rook could reach the knight on f3, but it couldn’t jump over it.',
        question: 'Why?',
        arrows: ['b3f3'],
      })
    } else if (afterRook) {
      respond({
        title: 'Kings must avoid attacks.',
        text: 'A rook moves straight across a row. If Black’s king stepped onto row 7, your rook could reach it. That makes the step illegal.',
        arrows: ['d7g7'],
        highlights: ['g8'],
        question: 'Why?',
      })
    } else respond({ ...coachFact(b, attempt ? 'illegal' : 'simple', attempt), question: 'Why?' })
  }
  function explore() {
    respond(
      {
        title: 'Try a move.',
        text:
          'Choose a ' +
          (b.turn() === 'w' ? 'white' : 'black') +
          ' piece and move it. I’ll explain what happens here. Your original board stays saved.',
      },
      'free',
    )
  }
  function testMe() {
    cancel()
    setResponses([])
    resetRound()
    setMode('quiz')
  }
  async function analyse() {
    cancel()
    resetRound()
    setMode('answer')
    evidence(undefined)
    const ctrl = new AbortController()
    pending.current = ctrl
    mark(true)
    try {
      const e = await search(line.fen, history, deep ? 20 : 12, deep ? 3600 : 850, 20, ctrl.signal)
      if (ctrl.signal.aborted) return
      const demo = new Chess(fen),
        m = demo.move(e.best)
      const insight = coachFact(demo, 'changed')
      const lead = 'Move the ' + pieceNames[m.piece] + ' from ' + m.from + ' to ' + m.to + '.'
      respond({
        title: lead,
        text: insight.text,
        arrows: [e.best],
        move: e.best,
        question: 'What move would Stockfish try?',
      })
      evidence(e)
    } catch {
      if (!ctrl.signal.aborted)
        respond({ title: 'The search stopped.', text: 'Try a shorter search or ask about a specific move.' })
    } finally {
      if (pending.current === ctrl) {
        pending.current = null
        mark(false)
      }
    }
  }
  function ask(q: string) {
    const text = q.trim()
    if (!text || busy) return
    write('')
    if (rolling && /^[123]$/.test(text)) return answer(question.options[Number(text) - 1].square)
    if (rolling && /^[a-h][1-8]$/i.test(text)) return answer(text.toLowerCase())
    if (/^why[?.! ]*$/i.test(text)) return askWhy()
    const a = askChess(b, text, attempt)
    if (a.action === 'engine' && b.moves().length && !b.isInsufficientMaterial()) return void analyse()
    if (a.action === 'challenge') return testMe()
    if (a.action === 'explore') return explore()
    respond({ ...a, question: text })
    if (a.action === 'unknown') expand(true)
  }
  function answer(s: string) {
    if (!rolling) return
    const option = question.options.find((o) => o.square === s)
    const from = question.from,
      candidate = from && from + s
    if (from === s) {
      pick(undefined)
      setHint(true)
      return
    }
    let found: Guess
    if (option)
      found = {
        ...option,
        why: option.correct ? question.success : option.why,
        move: option.correct ? candidate : undefined,
      }
    else if (from && candidate) {
      const legal = b.moves({ square: from as Square, verbose: true }).find((m) => m.to === s)
      if (legal && !legal.promotion) {
        found = {
          square: s,
          correct: true,
          move: legal.lan,
          why:
            s +
            ' also works. The ' +
            pieceNames[legal.piece] +
            ' can reach it without leaving its king in check.',
        }
      } else if (legal) {
        setHint(true)
        return
      } else found = { square: s, correct: false, why: coachFact(b, 'illegal', candidate).text }
    } else
      found = {
        square: s,
        correct: false,
        why: 'Choose one of the three numbered squares. Look for the piece with a cross on top.',
      }
    setHint(false)
    pick(found)
    restart((n) => n + 1)
    over('')
  }
  useDigits(rolling ? question.options.length : 0, (i) => answer(question.options[i].square))
  const clues = useMemo<Partial<Tip> & { axis?: string[] }>(() => {
    if (page !== 'Coach') return {}
    if (symbol && recent) {
      const t = symbol.text
      if (/^[a-h1-8]$/.test(t)) {
        const start = symbol.meaning.includes('start')
        const dest = start ? recent.from : recent.to
        const row = /[1-8]/.test(t)
        return {
          arrows: [],
          highlights: [dest],
          axis: row ? Array.from('abcdefgh', (file) => file + t) : Array.from('12345678', (rank) => t + rank),
        }
      }
      if (t === '+' || t === '#') {
        const king = b.findPiece({ type: 'k', color: b.turn() })[0]
        return { highlights: [king], arrows: b.attackers(king, recent.color).map((s) => s + king) }
      }
      if (t === 'x')
        return {
          highlights: [recent.isEnPassant() ? recent.to[0] + recent.from[1] : recent.to],
          arrows: [recent.lan],
        }
      return { highlights: [recent.to] }
    }
    if (quiz && guess) {
      const u = question.from && question.from + guess.square
      if (guess.correct) return { arrows: guess.move ? [guess.move] : [], highlights: [guess.square] }
      if (u) return coachFact(b, 'illegal', u)
      return { highlights: [guess.square] }
    }
    if (quiz && hint) return { highlights: question.highlights }
    if (quiz && afterRook) return {}
    return tip
  }, [b, page, guess, quiz, tip, question, hint, afterRook, symbol, recent])
  const arrows = clues.arrows || empty
  const trace =
    page !== 'Coach'
      ? []
      : clues.axis
        ? clues.axis
        : quiz && afterRook && !correct
          ? 'defghcba'.split('').map((f) => f + '7')
          : arrows.length
            ? traceLine(arrows[0])
            : clues.highlights || []
  const pins =
    quiz && correct && guess
      ? [{ square: guess.square, number: 1, state: 'right' as const }]
      : quiz
        ? question.options.map((o, i) => ({
            square: o.square,
            number: i + 1,
            state:
              o.square === guess?.square
                ? mood === 'right'
                  ? ('right' as const)
                  : ('again' as const)
                : undefined,
          }))
        : undefined
  const topics: [string, Parameters<typeof coachFact>[1]][] = [
    ['What changed?', 'changed'],
    ['What is hanging?', 'loose'],
    ['What is my opponent threatening?', 'threat'],
    ['Why is this illegal?', 'illegal'],
    ['Explain it more simply', 'simple'],
    ['Give me a hint', 'hint'],
  ]
  const playResult = (j: number) => {
    if (result) jump(index + j + 1, { ...line, moves: [...history, ...result.pv] }, 'free')
  }
  const title = original.title && original.title !== 'Coach' ? original.title : 'Board practice'
  const viewKey = [page, mode, pulse].join('-')
  const goBack = () => {
    resetRound()
    if (responses.length > 1) setResponses(responses.slice(0, -1))
    else testMe()
  }
  return (
    <Stage
      title="Coach"
      subtitle={title + ' · Offline'}
      fen={line.fen}
      moves={line.moves}
      cursor={index}
      panelView={viewKey}
      hideMoves
      onMove={branch}
      choiceMode={quiz}
      locked={page !== 'Coach' || busy}
      onIllegal={illegal}
      onSquare={
        quiz
          ? (s) => {
              answer(s)
              return true
            }
          : undefined
      }
      pins={pins}
      hoverSquare={correct ? '' : hover}
      onHoverSquare={correct ? undefined : over}
      trail={{ squares: trace, mood, id: pulse }}
      arrows={arrows}
      highlights={clues.highlights}
      actions={
        <button onClick={() => go(p.returnPage || 'learn', { arenaOpen: !!p.returnArena })}>
          <ArrowLeft />
          Return to study
        </button>
      }
      footer={
        (line.moves.length > 0 || changed) && (
          <div className="coach-history">
            {changed && page !== 'Reply' && (
              <button
                onClick={restore}
                title="Restore original position"
                aria-label="Restore original position"
              >
                <RotateCcw />
                Reset
              </button>
            )}
            {!!line.moves.length && (
              <>
                <button aria-label="Previous move" disabled={!index} onClick={() => jump(index - 1)}>
                  <ChevronLeft />
                </button>
                <span>{recent ? recent.san : 'Start'}</span>
                <button
                  aria-label="Next move"
                  disabled={index === line.moves.length}
                  onClick={() => jump(index + 1)}
                >
                  <ChevronRight />
                </button>
              </>
            )}
            <button onClick={() => review(line.fen, line.moves, index)}>Explore in Review</button>
          </div>
        )
      }
    >
      <div className="coach">
        {page === 'Share' ? (
          <>
            <button className="back-coach" onClick={() => tab('Coach')}>
              <ArrowLeft />
              Back to coach
            </button>
            <Share
              track={{ ...line, moves: history, attempt }}
              result={result}
              initialQuestion={draft || tip.question}
              onReply={(r) => {
                accept(r)
                jump(0, { fen: r.fen, moves: [] })
                tab('Reply')
              }}
            />
          </>
        ) : page === 'Reply' && reply ? (
          <div className="stack">
            <div className="row">
              <Owl />
              <h2>Coach reply</h2>
              <TutorAudio compact />
            </div>
            <p>{reply.explanation}</p>
            <p className="note">{reply.exercise}</p>
            {reply.variations.map((v, j) => (
              <button
                key={j}
                onClick={() => jump(0, { fen: reply.fen, moves: v.moves, title: 'Coach variation' })}
              >
                Study · {v.label}
              </button>
            ))}
            {line.moves.length > 0 && (
              <>
                <p>{base.text}</p>
                <button
                  className="primary"
                  disabled={index === line.moves.length}
                  onClick={() => jump(index + 1)}
                >
                  Step forward
                  <ArrowRight />
                </button>
              </>
            )}
            <button onClick={restore}>
              <RotateCcw />
              Restore original position
            </button>
            <button onClick={() => tab('Share')}>
              <Share2 />
              Share
            </button>
          </div>
        ) : (
          <>
            <div className="coach-head">
              <Owl mood={mood} />
              <h2>Your coach</h2>
              <TutorAudio compact />
              <button
                aria-label="Share"
                title="Share"
                onClick={() => {
                  cancel()
                  tab('Share')
                }}
              >
                <Share2 />
                <span>Share</span>
              </button>
            </div>
            {tip.question && (
              <div className="asked">
                <button onClick={goBack} aria-label="Previous answer">
                  <ArrowLeft />
                </button>
                <span>{tip.question}</span>
              </div>
            )}
            <div className="coach-answer" key={tip.title + tip.text} aria-live="polite">
              <h3>{tip.title}</h3>
              <p>{tip.text}</p>
            </div>
            {quiz ? (
              <section className={'challenge ' + mood}>
                {correct ? (
                  <div className="won" key={pulse}>
                    <Verdict right title="You found it!">
                      {guess!.why}
                    </Verdict>
                    {guess?.move ? (
                      <button className="primary wide" onClick={() => branch(guess.move!)}>
                        Play it on the board
                        <ArrowRight />
                      </button>
                    ) : (
                      <button
                        className="primary wide"
                        onClick={() => go(p.returnPage || 'learn', { arenaOpen: !!p.returnArena })}
                      >
                        Continue studying <ArrowRight />
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <h3>
                      <Sparkles />
                      Your turn
                    </h3>
                    <p>{question.prompt}</p>
                    <div className="options">
                      {question.options.map((o, i) => {
                        const miss = guess?.square === o.square
                        return (
                          <button
                            key={o.square}
                            aria-label={'Option ' + (i + 1) + ', ' + o.square}
                            className={(miss ? 'miss ' : '') + (hover === o.square ? 'paired' : '')}
                            onPointerEnter={() => over(o.square)}
                            onPointerLeave={() => over('')}
                            onFocus={() => over(o.square)}
                            onBlur={() => over('')}
                            onClick={() => answer(o.square)}
                          >
                            <span>{miss ? <X /> : i + 1}</span>
                            {o.square}
                          </button>
                        )
                      })}
                    </div>
                    {guess && (
                      <Verdict key={pulse} right={false} title="Try again">
                        {guess.why}
                      </Verdict>
                    )}
                    {hint && (
                      <div role="status" className="coach-clue">
                        <Lightbulb />
                        {question.hint}
                      </div>
                    )}
                    <div className="quiz-tools">
                      <button
                        onClick={() => {
                          setHint(!hint)
                          pick(undefined)
                        }}
                      >
                        <Lightbulb />
                        {hint ? 'Hide hint' : 'Hint'}
                      </button>
                      <button onClick={explore}>
                        <MousePointerClick />
                        Try a move
                      </button>
                    </div>
                  </>
                )}
              </section>
            ) : (
              <>
                {reading && (
                  <div className="read-together">
                    <div className="notation-parts" role="group" aria-label="Read the move">
                      {parts.map((pt, i) => (
                        <button
                          key={i}
                          aria-pressed={token === i}
                          onClick={() => {
                            setToken(token === i ? -1 : i)
                            restart((n) => n + 1)
                          }}
                        >
                          {pt.text}
                        </button>
                      ))}
                    </div>
                    <p role="status" key={token}>
                      {symbol?.meaning || 'Choose a symbol to see it on the board.'}
                    </p>
                  </div>
                )}
                {tip.move && (
                  <button className="primary wide" onClick={() => branch(tip.move!)}>
                    Play it on the board
                    <ArrowRight />
                  </button>
                )}
                {result && tip.move === result.best && (
                  <div className="stack engine-sample">
                    <small>A sampled Stockfish line · {score(result)}</small>
                    <div className="row">
                      {replay(fen, result.pv)
                        .history()
                        .map((s, j) => (
                          <button key={j} onClick={() => playResult(j)}>
                            {s}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
                <div className="coach-actions">
                  <button onClick={testMe}>
                    <Sparkles />
                    Test me
                  </button>
                  {mode !== 'free' && (
                    <button onClick={explore}>
                      <MousePointerClick />
                      Try a move
                    </button>
                  )}
                  {mode === 'free' && (
                    <button onClick={restore}>
                      <RotateCcw />
                      Start over
                    </button>
                  )}
                </div>
              </>
            )}
            <section className="followup">
              {!guess && !more && <strong className="suggested-label">Suggested questions</strong>}
              <div className="suggestions">
                <button onClick={askWhy}>Why?</button>
                {recent && tip.question !== 'What does ' + recent.san + ' mean?' ? (
                  <button onClick={() => ask('What does ' + recent.san + ' mean?')}>
                    What does {recent.san} mean?
                  </button>
                ) : (
                  <button onClick={() => ask('What is my opponent threatening?')}>What’s the threat?</button>
                )}
                <button
                  aria-label="More questions"
                  title="More questions"
                  aria-expanded={more}
                  onClick={() => expand(!more)}
                >
                  <Ellipsis />
                </button>
              </div>
              {more && (
                <div className="question-list">
                  {topics.map(([label, topic]) => (
                    <button
                      key={label}
                      onClick={() => respond({ ...coachFact(b, topic, attempt), question: label })}
                    >
                      {label}
                      <ChevronRight />
                    </button>
                  ))}
                  <div className="engine-choice">
                    <label>
                      <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} />{' '}
                      Deeper search
                    </label>
                    <button onClick={analyse} disabled={!b.moves().length || b.isInsufficientMaterial()}>
                      Show a verified line
                    </button>
                  </div>
                </div>
              )}
              {busy ? (
                <button className="wide" onClick={cancel}>
                  Cancel search
                </button>
              ) : (
                <form
                  className="question-box"
                  onSubmit={(e) => {
                    e.preventDefault()
                    ask(draft)
                  }}
                >
                  <input
                    value={draft}
                    onChange={(e) => write(e.target.value)}
                    placeholder="Ask a chess question…"
                    aria-label="Ask a chess question"
                    maxLength={220}
                  />
                  <button aria-label="Ask" title="Ask" disabled={!draft.trim()}>
                    <ArrowUp />
                  </button>
                </form>
              )}
            </section>
          </>
        )}
      </div>
    </Stage>
  )
}
