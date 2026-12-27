import { phone } from './PhoneInstall'
import { moveChoices, quickReason } from './round'
import { Arena } from './Arena'
import { cue } from './sound'
import { lessonFilm } from './lessonFilm'
import { teachPlan, specialCorrection } from './teachPlan'
import { usePassingMove } from './PassingMove'
import { MoveTutorial } from './MoveTutorial'
import { PracticeRoom } from './PracticeRoom'
import './lesson-studio.css'
import {
  PlayCircle,
  BookOpen,
  CheckCircle2,
  Zap,
  CornerDownLeft,
  ScanEye,
  Pointer,
  Brain,
} from 'lucide-react'
import { Owl, Verdict, useDigits, TutorAudio, type Mood } from './Feedback'
import { lessonFeedback } from './lessonFeedback'
import { answerDiagram, diagram, moveDiagram, resultDiagram, references, type Diagram } from './lessonCues'
import { X, MessageCircle } from 'lucide-react'
import { recall } from './recall'
import { useEffect, useState, useMemo } from 'react'
import {
  ArrowRight,
  Dumbbell,
  ChevronRight,
  Eye,
  Lightbulb,
  LayoutGrid,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { explain } from '../tutor.js'
import { Stage } from './Stage'
import { useDesk } from './desk'
import {
  chapters,
  lessons,
  replay,
  aid,
  accepted,
  record,
  canEarn,
  pieceNames,
  type Attempt,
} from './academy'
import { Puzzles, Lab, Study } from './Practice'
import { RookGuide, PiecePattern, type Part } from './FirstMove'
import Language from './Language'
import './training.css'
import './lesson-focus.css'
import { LessonPath } from './LessonPath'
import { LessonTrack, Achievement, PaceButton } from './LessonTrack'
import { startPatch, recommendation, nextLesson, savedLesson } from './journey'

export default function Training() {
  const { p } = useDesk()
  switch (p.page) {
    case 'study':
      return <Study />
    case 'lab':
      return <Lab />
    case 'puzzles':
      return p.arenaOpen ? <Arena /> : <Puzzles />
    default:
      return <Learn />
  }
}

export function Hints({ level, hint }: { level: number; hint: (n: number) => void }) {
  return (
    <div className="row bw-hints">
      {level < 3 && (
        <button onClick={() => hint(level + 1)}>
          <Lightbulb size={16} />
          {['Hint', 'Which piece?', 'Show arrow'][level]}
        </button>
      )}
      {level < 4 && (
        <button className="link" onClick={() => hint(4)}>
          <Eye size={16} />
          Reveal move
        </button>
      )}
    </div>
  )
}

type Warmup = NonNullable<ReturnType<typeof teachPlan>['choices']>
type Option = Warmup['options'][number]

function Spot({
  diagram,
  action,
  skip,
  q,
  chosen,
  answer,
  hover,
  over,
  clue,
  showClue,
  pulse,
}: {
  diagram?: string
  action: React.ReactNode
  skip?: () => void
  q: Warmup
  chosen?: Option
  answer: (o: Option) => void
  hover: string
  over: (sq: string) => void
  clue: boolean
  showClue: () => void
  pulse: number
}) {
  return (
    <section className="challenge lesson-check">
      {action}
      <div className="lesson-prompt">
        {diagram && <PiecePattern id={diagram} />}
        <h3>{q.prompt}</h3>
      </div>
      <div className="options">
        {q.options.map((o, j) => (
          <button
            key={o.square}
            className={(o === chosen ? 'miss ' : '') + (o.square === hover ? 'paired' : '')}
            aria-label={'Option ' + (j + 1) + ', ' + o.square}
            onPointerEnter={() => over(o.square)}
            onPointerLeave={() => over('')}
            onFocus={() => over(o.square)}
            onBlur={() => over('')}
            onClick={() => answer(o)}
          >
            <span>{o === chosen ? <X /> : j + 1}</span>
            {o.square}
          </button>
        ))}
      </div>
      {chosen && (
        <Verdict key={pulse} right={false} title="Try again">
          {chosen.why}
        </Verdict>
      )}
      {clue && (
        <div className="coach-clue">
          <Lightbulb />
          {q.hint}
        </div>
      )}
      {(!clue || skip) && (
        <div className="quiz-tools task-skip">
          {!clue && (
            <button onClick={showClue}>
              <Lightbulb />
              Hint
            </button>
          )}
          {skip && (
            <button className="skip-spot" onClick={skip}>
              Go to move <ArrowRight />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function QuickQuiz({
  question,
  options,
  answer,
  choose,
  pulse,
}: {
  question: string
  options: string[]
  answer: string
  choose: (v: string) => void
  pulse: number
}) {
  return (
    <section className="lesson-quiz">
      <div className="quiz-heading">
        <div className="bonus-label">
          <Sparkles /> Quick check · Optional
        </div>
        <strong>{question}</strong>
      </div>
      <div className="lesson-options">
        {options.map((x, i) => (
          <button key={x} className={answer === x ? 'miss' : ''} onClick={() => choose(x)}>
            <span>{answer === x ? <X /> : i + 1}</span>
            {x}
          </button>
        ))}
      </div>
    </section>
  )
}

function Learn() {
  const { p, set, go, review, ask } = useDesk()
  const t = p.train.learn ?? {},
    l = lessons.find((l) => l.id === t.id) ?? lessons[0],
    chapter = chapters.find((c) => c.lessons.includes(l))!
  const first = l === lessons[0],
    second = l === lessons[1]
  const moves: string[] = t.moves || [],
    i = moves.length,
    cursor = t.cursor ?? i,
    step = l.steps[i],
    complete = !step
  const lineKey = moves.join(' ')
  const current = useMemo(() => replay(l.fen, moves), [l, lineKey]),
    pos = current.fen()
  const atHead = cursor === i,
    next = nextLesson(p, l)
  const nextChapter =
    next && !chapter.lessons.includes(next) ? chapters.find((c) => c.lessons.includes(next)) : undefined
  const [practiceOpen, setPractice] = useState(false)
  const course = !!p.pathOpen
  const show = (pathOpen: boolean) => set({ pathOpen, pathSuggested: false })
  const [selected, select] = useState('')
  const [part, setPart] = useState<Part>('')
  const [clue, clueOn] = useState(false)
  const [hover, over] = useState('')
  const [nudge, remind] = useState(0)
  const [frame, film] = useState(-1)
  const [reading, read] = useState<import('./Language').Part>()
  const [detail, showDetail] = useState<'answer' | 'prior' | 'idea'>()
  const [pulse, animate] = useState(0)
  const refresh = () => animate((n) => n + 1)
  const plan = useMemo(() => teachPlan(l, moves), [l, lineKey])
  const last = useMemo(() => current.history({ verbose: true }).at(-1), [current])
  const showingFilm = frame >= 0
  const frames = useMemo(
    () => (last && showingFilm ? lessonFilm(last, current) : []),
    [last, current, showingFilm],
  )
  const history = useMemo(
    () => (atHead ? undefined : teachPlan(l, moves.slice(0, cursor))),
    [atHead, l, cursor, lineKey],
  )
  const scene = frames[frame]
  const quiz = l.quiz || recall[l.id]
  const [question, correct, other] = quiz || []
  const options = l.id.charCodeAt(l.id.length - 1) % 2 ? [other, correct] : [correct, other]
  const quizAnswer: string = typeof t.quizAnswer === 'string' ? t.quizAnswer : ''
  const solvedQuiz = !!quiz && quizAnswer === correct
  const response = quizAnswer ? lessonFeedback(l, solvedQuiz) : ''
  const q = plan.choices
  const chosen = q?.options.find((o) => o.square === t.spot)
  const lead = usePassingMove(
    l,
    !course && atHead && !i && !scene,
    !p.prefs.moveFirst && !t.spot && !t.skipped && !t.feedback && !t.hint,
  )
  const inLesson = atHead && !course && !scene && !lead.active && !practiceOpen && !detail
  const decoding = !!(reading || part)
  const spotting = !!(
    inLesson &&
    q &&
    !decoding &&
    (step?.auto || !(p.prefs.moveFirst || l.test)) &&
    !selected &&
    !chosen?.correct &&
    !t.skipped &&
    !t.feedback &&
    !t.hint &&
    !(first && t.practice)
  )
  const choices = useMemo(() => moveChoices(pos, step), [pos, step])
  const quickMoves =
    ((!l.test && !p.prefs.moveFirst && chosen?.correct && !t.skipped) || t.numbered) && !t.hint ? choices : []
  const tappable = !!(inLesson && quickMoves.length && !selected && !part && !reading)
  function tapMove(n: number) {
    const move = quickMoves[n]
    if (!move || !tappable) return
    over('')
    remind(0)
    advance(move.lan, true)
  }
  const checking = inLesson && !decoding && complete && !!quiz && !solvedQuiz
  const chooseQuiz = (v: string) => {
    save({ quizAnswer: v })
    cue(v === correct ? 'complete' : 'retry', p.prefs)
    refresh()
  }
  function chooseSpot(o: Option) {
    setPart('')
    read(undefined)
    remind(0)
    save({ spot: o.square, quick: !!(t.quick || (o.correct && choices.length && !step.auto)) })
    over('')
    clueOn(false)
    refresh()
    cue(o.correct ? 'success' : 'retry', p.prefs)
  }
  function digit(n: number) {
    if (spotting && q?.options[n]) chooseSpot(q.options[n])
    else if (tappable) tapMove(n)
    else if (checking && options[n]) chooseQuiz(options[n])
  }
  useDigits(spotting ? 3 : tappable ? quickMoves.length : checking ? 2 : 0, digit)
  useEffect(() => {
    if (!inLesson || decoding || !(solvedQuiz || (step?.auto && chosen?.correct))) return
    const key = (e: KeyboardEvent) => {
      if (
        e.key !== 'Enter' ||
        e.repeat ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        (e.target as Element)?.closest(
          'input,textarea,select,button:not(.sq),summary,dialog,[contenteditable]',
        ) ||
        document.querySelector('.owl-response,.board.watching,[role="dialog"]')
      )
        return
      e.preventDefault()
      if (solvedQuiz) {
        if (next) open(next.id)
        else go('today')
      } else advance(step.move)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const save = (v: any, extra: any = {}) =>
    set({ train: { ...p.train, learn: { ...t, id: l.id, ...v } }, ...extra })
  function open(id: string, practice = false, restart = false) {
    show(false)
    showDetail(undefined)
    setPractice(false)
    film(-1)
    select('')
    read(undefined)
    over('')
    clueOn(false)
    cue('step', p.prefs)
    const target = lessons.find((x) => x.id === id)
    if (target) set(startPatch(p, target, restart || id === l.id, practice))
  }
  function mark(outcome: Attempt['outcome']) {
    return [...p.attempts, record(p.attempts, 'lesson', l.id, [chapter.name], outcome)]
  }
  function miss(u: string, feedback: string) {
    cue('retry', p.prefs)
    clueOn(false)
    over('')
    read(undefined)
    animate((n) => n + 1)
    const extra = t.missed || t.helped ? {} : { attempts: mark('incorrect') }
    save(
      {
        feedback,
        missed: true,
        attempt: u,
        lines: [],
      },
      extra,
    )
  }
  function advance(u: string, quick = false) {
    if (!step || !atHead) return
    setPart('')
    read(undefined)
    clueOn(false)
    if (!accepted(pos, u, step.move, step.any)) {
      const b = replay(pos, [u])
      miss(
        u,
        specialCorrection(l, i, u) ||
          (quick || step.move.length === 5 || u.slice(2, 4) === step.move.slice(2, 4)
            ? quickReason(pos, u, step)
            : first
              ? u.startsWith('d4')
                ? 'Your rook can go there. Select it again to see the route to d7.'
                : 'That’s the king. Try the castle-shaped rook.'
              : (b.isCheckmate()
                  ? 'You found mate! This exercise follows a different plan. '
                  : 'Legal move. This drill asks for another idea. ') + explain(pos, u)),
      )
      return
    }
    const finished = i + 1 === l.steps.length
    const independent = !(t.practice || t.helped || t.missed || t.quick || quick) && canEarn(p.attempts, l.id)
    const end = finished
      ? {
          done: {
            ...p.done,
            [l.id]: {
              at: Date.now(),
              independent: independent || !!p.done[l.id]?.independent,
            },
          },
          attempts: independent ? mark('independent') : p.attempts,
        }
      : {}
    const why = u === step.move ? step.why : 'Another correct solution. ' + explain(pos, u)
    save(
      {
        moves: [...moves, u],
        quick: !!(t.quick || quick),
        numbered: false,
        spotted: !!(t.spotted || chosen?.correct),
        cursor: i + 1,
        hint: 0,
        feedback: '',
        attempt: '',
        lines: [],
        why,
        independent,
        thought: step.auto ? t.why : '',
        waiting: false,
        spot: '',
        skipped: false,
        quizAnswer: '',
      },
      end,
    )
  }
  const h =
    step && !step.auto
      ? aid(
          pos,
          step.move,
          t.hint || 0,
          first
            ? 'Find the castle with a flat top. The piece with a cross is your king.'
            : second
              ? 'Scan the rook’s row and column. Where does an enemy piece block its path?'
              : step.hint,
        )
      : null
  function hint(level: number) {
    cue('hint', p.prefs)
    clueOn(false)
    refresh()
    save(
      {
        hint: level,
        helped: true,
        revealed: level === 4 || t.revealed,
        feedback: '',
        lines: [],
        skipped: true,
        spot: '',
      },
      level === 4 && !t.revealed
        ? { attempts: mark('revealed') }
        : !t.helped
          ? { attempts: mark('hinted') }
          : {},
    )
  }
  const title =
    chapter.name + ' · ' + 'Lesson ' + (chapter.lessons.indexOf(l) + 1) + ' of ' + chapter.lessons.length
  const guided = first && inLesson && !complete
  const picked = selected === 'd4'
  const showArrow = guided && (picked || t.hint >= 3)
  useEffect(() => {
    setPart('')
    read(undefined)
    showDetail(undefined)
    over('')
    clueOn(false)
  }, [l.id, course, lineKey, cursor])
  useEffect(() => {
    if (selected) {
      setPart('')
      read(undefined)
      clueOn(false)
      over('')
    }
  }, [selected])
  const selectPart = (part: Part) => {
    setPart(part)
    refresh()
    cue('step', p.prefs)
  }
  const changeScene = (n: number) => {
    film(n)
    setPart('')
    read(undefined)
    refresh()
    cue('step', p.prefs)
  }
  const readMove =
    cursor > 0 && (!first || !atHead) ? (
      <Language
        key={l.id + '-' + cursor}
        lessonId={l.id}
        repeated={(atHead ? current : replay(l.fen, moves.slice(0, cursor))).isThreefoldRepetition()}
        fen={replay(l.fen, moves.slice(0, cursor - 1)).fen()}
        move={moves[cursor - 1]}
        onPart={(pt) => {
          read(pt)
          refresh()
          if (pt) cue('step', p.prefs)
        }}
      />
    ) : null
  const selectVerb = phone ? 'Tap' : 'Click'
  const task = first ? selectVerb + (picked ? ' the gold square.' : ' the white rook.') : plan.task
  const pass = choices.find((m) => m.lan === step.move && m.isEnPassant())
  const takingPass = pass && selected === pass.from
  const failed = !!t.feedback && !selected
  const missed = spotting && chosen && !chosen.correct
  const answered = !!chosen?.correct && !selected && !failed && !t.hint
  const phase = spotting
    ? step.auto
      ? 'predict'
      : 'spot'
    : tappable
      ? 'play'
      : checking
        ? 'bonus'
        : undefined
  useEffect(() => remind(0), [phase, l.id, lineKey, t.spot, t.attempt, clue])
  const mover = current.turn() === 'w' ? 'White' : 'Black'
  const ActionIcon = nudge || phase === 'play' ? Pointer : phase === 'predict' ? Brain : ScanEye
  const action = phase && phase !== 'bonus' && (
    <small role="status" key={phase + nudge} className={'action-cue' + (nudge ? ' remind' : '')}>
      <ActionIcon />
      {nudge
        ? 'Choose a numbered square'
        : phase === 'spot'
          ? 'Pick a number · No move yet'
          : phase === 'predict'
            ? 'Pick a number for ' + mover
            : 'Pick a number to move'}
    </small>
  )
  const replyPiece =
    step?.auto && answered ? current.get(step.move.slice(0, 2) as import('chess.js').Square) : undefined
  const isReply = !!step?.auto
  const happy = !!(!scene && ((complete && (!quizAnswer || solvedQuiz)) || answered || (guided && picked)))
  const mood: Mood = scene
    ? 'ready'
    : failed || missed || (quizAnswer && !solvedQuiz)
      ? 'again'
      : happy
        ? 'right'
        : 'ready'
  const heading = scene
    ? scene.title
    : complete
      ? first
        ? 'You played Rd7'
        : current.isCheckmate()
          ? 'Checkmate'
          : 'Well played'
      : answered
        ? 'You found it!'
        : first
          ? 'Your first move'
          : isReply
            ? 'Predict the reply'
            : l.test
              ? 'Your challenge'
              : spotting
                ? 'Find the square'
                : 'Make your move'
  const pins = tappable
    ? quickMoves.map((m, n) => ({
        square: m.to,
        number: n + 1,
        state: t.attempt === m.lan ? ('again' as const) : undefined,
      }))
    : spotting && !reading
      ? q?.options.map((o, n) => ({
          square: o.square,
          number: n + 1,
          state: o === chosen ? ('again' as const) : undefined,
        }))
      : undefined
  const start = step?.move.slice(0, 2)
  const namedGoal = !!step && plan.taskFocus.includes(step.move.slice(2, 4))
  const wrongPiece = !!(selected && selected !== start && (pass || t.hint >= 2 || namedGoal))
  const detailTitle = answered ? 'Why that square?' : last ? 'What changed?' : 'How it works'
  const openDetail = () => {
    showDetail(answered ? 'answer' : last ? 'prior' : 'idea')
    over('')
    refresh()
  }
  function illustration(): Diagram {
    if (scene) return scene
    if (reading) return reading
    if (part) return diagram()
    if (history) return resultDiagram(history)
    if (detail === 'prior') return resultDiagram(plan)
    if (complete) return resultDiagram(plan, response || question)
    if (detail === 'idea') return diagram(plan.focus)
    if (q && (detail === 'answer' || (isReply && answered))) return answerDiagram(q)
    if (spotting && q) return diagram(clue ? [...q.focus, ...references(q.hint)] : q.focus)
    if (!inLesson || isReply) return diagram()
    // The move question has replaced Spot. Never carry its answer, or a
    // hypothetical line from an incorrect attempt, into the new position.
    if (showArrow || takingPass || t.hint >= 3) return moveDiagram(step.move)
    if (wrongPiece) return diagram([start])
    if (h?.words) return diagram(h.highlights.length ? h.highlights : l.test ? [] : [start])
    if (tappable)
      return diagram([start, ...plan.taskFocus.filter((s) => !quickMoves.some((m) => m.to === s))])
    if (pass || guided) return diagram([start])
    if (selected && selected !== start) return diagram()
    if (namedGoal) return moveDiagram(step.move)
    return diagram(plan.taskFocus, plan.arrows)
  }
  const { focus, arrows, path, move } = illustration()
  const tone = (
    scene ? frame === 2 : (complete && solvedQuiz) || (isReply && answered) || detail === 'answer'
  )
    ? 'right'
    : 'ready'
  const showStep = () => {
    cue('step', p.prefs)
    clueOn(false)
    over('')
    save({ skipped: true, spot: '' })
    refresh()
  }
  const explainButton = last && (
    <button className="film-link" onClick={() => changeScene(0)}>
      <PlayCircle />
      Show me why
    </button>
  )
  if (lead.preview && !practiceOpen) return lead.preview
  if (practiceOpen)
    return (
      <PracticeRoom
        lesson={l}
        moves={moves}
        attempt={t.attempt}
        back={() => {
          setPractice(false)
          refresh()
        }}
        restart={() => open(l.id, !!(t.missed || t.helped || t.practice || i))}
        helped={() => {
          if (!complete && !t.missed && !t.helped && !t.practice)
            save({ helped: true }, { attempts: mark('hinted') })
        }}
      />
    )
  if (course) {
    const target = p.pathSuggested ? recommendation(p).lesson : l
    return (
      <LessonPath
        active={target.id}
        close={() => {
          show(false)
          if (p.pathSuggested && target !== l) set(startPatch(p, target))
        }}
        back={p.pathSuggested ? () => go('learn', { guideOpen: true }) : () => show(false)}
        open={(id, restart) => open(id, false, restart)}
      />
    )
  }
  return (
    <Stage
      key={l.id}
      title={l.title}
      subtitle={title}
      fen={l.fen}
      moves={moves}
      cursor={scene && frame === 0 ? i - 1 : cursor}
      flip={l.fen.split(' ')[1] === 'b'}
      isLesson
      filmStep={frame}
      locked={!!scene || !!detail || !!reading || course || isReply || !atHead || complete}
      lessonMove={move}
      retrySquare={
        failed &&
        t.attempt?.slice(2, 4) !== step?.move.slice(2, 4) &&
        !move &&
        !decoding &&
        !scene &&
        inLesson &&
        !t.hint
          ? t.attempt?.slice(2, 4)
          : undefined
      }
      hideMoves={!!scene || course}
      onMove={advance}
      onCursor={(j) => save({ cursor: j })}
      onIllegal={(u, reason) =>
        miss(
          u,
          first && u[0] !== u[2] && u[1] !== u[3] && u.startsWith('d4')
            ? 'A rook can’t move diagonally. ' + selectVerb + ' the rook again to see the straight arrow.'
            : specialCorrection(l, i, u) || reason,
        )
      }
      inlineAsk={course || !!scene}
      optionSquares={
        tappable ? quickMoves.map((m) => m.to) : spotting ? q?.options.map((o) => o.square) : undefined
      }
      onDigit={spotting || checking || tappable ? digit : undefined}
      guided={guided}
      guide={first && inLesson ? part : ''}
      onSelection={select}
      onSquare={(s) => {
        if (!inLesson || reading) return false
        if (tappable) {
          const n = quickMoves.findIndex((m) => m.to === s)
          if (n >= 0) {
            tapMove(n)
            return true
          }
        }
        if (spotting && q) {
          const o = q.options.find((o) => o.square === s)
          if (o) {
            chooseSpot(o)
            return true
          }
        }
        // A number answers the question. Selecting the mover directly still
        // starts a normal move. Other taps should leave the question in place.
        if ((spotting || tappable) && (isReply || s !== start)) {
          remind((n) => n + 1)
          return true
        }
        if (guided && !picked && s !== 'd4') {
          selectPart('R')
          return true
        }
        return false
      }}
      onHoverSquare={over}
      hoverSquare={hover}
      pins={pins}
      panelView={[course, frame, detail, decoding, spotting, t.spot, t.quizAnswer, t.hint, t.feedback].join(
        '-',
      )}
      arrows={arrows}
      highlights={focus}
      trail={{ squares: path, mood: tone, id: i + '-' + pulse + '-' + Number(spotting) + '-' + selected }}
      actions={
        <button
          onClick={() => {
            show(!course)
            film(-1)
          }}
        >
          <LayoutGrid size={16} />
          All lessons
        </button>
      }
    >
      {!atHead ? (
        <div className="stack">
          <div className="owl-heading">
            <Owl />
            <h2>Look back</h2>
            <TutorAudio />
          </div>
          {!reading && <p>{cursor === 0 ? l.intro : history?.after}</p>}
          {readMove}
          <button className="primary" onClick={() => save({ cursor: i })}>
            Return to lesson
          </button>
          <button onClick={() => review(l.fen, moves, cursor)}>Explore here</button>
        </div>
      ) : detail ? (
        <div className="stack bw-lesson owl-lesson lesson-focus">
          <div className="owl-heading">
            <Owl mood={detail === 'answer' ? 'right' : 'ready'} />
            <h2>{detailTitle}</h2>
          </div>
          <p>{detail === 'answer' ? chosen?.why : detail === 'prior' ? plan.after : plan.idea}</p>
          <button className="primary" onClick={() => showDetail(undefined)}>
            Back to lesson <ArrowRight />
          </button>
        </div>
      ) : (
        <div
          data-decoding={decoding || undefined}
          data-lesson-phase={phase}
          className={'stack bw-lesson owl-lesson' + (scene ? '' : ' lesson-focus')}
          key={l.id + '-' + i}
        >
          <div className="owl-heading">
            <Owl mood={mood} />
            {scene ? (
              <div>
                <small>Replay · {frame + 1} of 3</small>
                <h2>{heading}</h2>
              </div>
            ) : (
              <div className="focus-status" aria-live="polite">
                {(answered || complete) && <CheckCircle2 />}
                <div>
                  <h2>{heading}</h2>
                  {complete && (
                    <small className="round-credit">
                      {t.independent ? 'Solved independently' : 'Practice recorded'}
                    </small>
                  )}
                </div>
              </div>
            )}
            {!scene && !complete && !l.test && <PaceButton />}
            <TutorAudio />
          </div>
          {!scene && (
            <LessonTrack
              spotted={!!(chosen?.correct || t.spotted)}
              lesson={l}
              index={i}
              spotting={spotting}
              solved={solvedQuiz}
              complete={complete}
            />
          )}
          {scene ? (
            <MoveTutorial scene={scene} frame={frame} change={changeScene} />
          ) : complete ? (
            <>
              {checking && (
                <QuickQuiz
                  question={question}
                  options={options}
                  answer={quizAnswer}
                  choose={chooseQuiz}
                  pulse={pulse}
                />
              )}
              {quizAnswer && (
                <Verdict
                  key={quizAnswer + pulse}
                  right={solvedQuiz}
                  title={solvedQuiz ? 'That’s right!' : 'Look again'}
                >
                  {response}
                </Verdict>
              )}
              <Achievement chapter={chapter} />
              {last && (
                <div className="move-receipt earned-move">
                  <span>
                    <img alt="" src={'./' + last.color + last.piece + '.svg'} />
                    {last.from}
                    <ArrowRight />
                    {last.to}
                    {last.captured && (
                      <>
                        <span>×</span>
                        <img
                          alt="Captured piece"
                          src={'./' + (last.color === 'w' ? 'b' : 'w') + last.captured + '.svg'}
                        />
                      </>
                    )}
                  </span>
                  {explainButton}
                </div>
              )}
              {next ? (
                <button
                  className={'wide next-lesson primary studio-next ' + (checking ? 'pending' : 'earned')}
                  aria-label={
                    first && next === lessons[1]
                      ? 'Try another rook'
                      : next.test
                        ? 'Take the chapter test'
                        : 'Next · ' + next.title
                  }
                  aria-description={next.title + (nextChapter ? ' · ' + nextChapter.name : '')}
                  onClick={() => open(next.id)}
                >
                  <span>
                    <small>
                      {savedLesson(p, next)
                        ? 'Resume lesson'
                        : next.test
                          ? 'Chapter challenge'
                          : 'Next lesson'}
                      {nextChapter && ' · ' + nextChapter.name}
                    </small>
                    {next.title}
                  </span>
                  {solvedQuiz && (
                    <kbd>
                      Enter <CornerDownLeft size={14} />
                    </kbd>
                  )}
                  <ArrowRight size={20} />
                </button>
              ) : (
                <button className="primary" onClick={() => go('today')}>
                  Back to Today <ArrowRight />
                </button>
              )}
              <div className="lesson-tools row">
                <button onClick={() => open(l.id, true)}>
                  <RotateCcw />
                  Replay
                </button>
                {first ? (
                  <details
                    onToggle={(e) => {
                      if (!e.currentTarget.open) setPart('')
                    }}
                  >
                    <summary>How to read Rd7</summary>
                    <RookGuide part={part} setPart={selectPart} />
                  </details>
                ) : (
                  readMove
                )}
                <button
                  onClick={() => ask({ fen: l.fen, moves, title: l.title })}
                  title="Open full Coach"
                  aria-label="Ask about this position"
                >
                  <MessageCircle />
                  Coach
                </button>
              </div>
            </>
          ) : (
            <>
              {spotting && q && (
                <Spot
                  action={action}
                  diagram={i === 0 && !l.test ? l.id : undefined}
                  skip={isReply ? undefined : showStep}
                  q={q}
                  answer={chooseSpot}
                  chosen={chosen}
                  hover={hover}
                  over={over}
                  clue={clue}
                  showClue={() => {
                    if (!t.helped && !t.missed) save({ helped: true }, { attempts: mark('hinted') })
                    clueOn(true)
                    cue('hint', p.prefs)
                  }}
                  pulse={pulse}
                />
              )}
              {isReply ? (
                <>
                  {replyPiece && (
                    <div className="reply-preview" role="status">
                      <img alt="" src={'./' + replyPiece.color + replyPiece.type + '.svg'} />
                      <strong>
                        {mover}’s {pieceNames[replyPiece.type]}
                      </strong>
                      <span>
                        {step.move.slice(0, 2)} <ArrowRight /> {step.move.slice(2, 4)}
                      </span>
                    </div>
                  )}
                  <div className="row reply-row">
                    <button className={answered ? 'primary' : 'link'} onClick={() => advance(step.move)}>
                      Show reply
                      <ArrowRight />
                    </button>
                    {decoding && <small>Take your time.</small>}
                  </div>
                </>
              ) : (
                <>
                  {!spotting && !decoding && (
                    <>
                      {tappable ? (
                        <section className="challenge lesson-check quick-play">
                          {action}
                          <h3>
                            <img alt="" src={'./' + quickMoves[0].color + quickMoves[0].piece + '.svg'} />
                            {pass ? 'Capture by landing on the square Black crossed.' : plan.task}
                          </h3>
                          <div className="options">
                            {quickMoves.map((m, n) => (
                              <button
                                key={m.lan}
                                aria-label={'Play ' + (n + 1) + ', ' + m.to}
                                className={
                                  (t.attempt === m.lan ? 'miss ' : '') + (hover === m.to ? 'paired' : '')
                                }
                                onPointerEnter={() => over(m.to)}
                                onPointerLeave={() => over('')}
                                onFocus={() => over(m.to)}
                                onBlur={() => over('')}
                                onClick={() => tapMove(n)}
                              >
                                <span>{t.attempt === m.lan ? <X /> : n + 1}</span>
                                {m.to}
                              </button>
                            ))}
                          </div>
                        </section>
                      ) : (
                        <div className={'move-task ' + (guided ? 'rook-task' : '')}>
                          <div>
                            {wrongPiece ? (
                              <h3>
                                {selectVerb} the piece on {start} first.
                              </h3>
                            ) : pass ? (
                              <div aria-live="polite">
                                <h3>
                                  {selectVerb}{' '}
                                  {takingPass ? 'the empty square ' + pass.to : 'your pawn on ' + pass.from}.
                                </h3>
                                <p>
                                  {takingPass
                                    ? `Black’s pawn crossed ${pass.to}. Landing there removes it from ${pass.to[0]}${pass.from[1]}.`
                                    : 'Black just moved two squares. You can capture it on the square it crossed.'}
                                </p>
                              </div>
                            ) : (
                              <h3>{task}</h3>
                            )}
                            {guided ? (
                              <p>
                                {picked
                                  ? 'Follow column d from row 4 to row 7.'
                                  : 'It’s the white piece that looks like a castle.'}
                              </p>
                            ) : l.id === 'bw-board-test' && !failed && !t.hint ? (
                              <p>
                                {!selected
                                  ? selectVerb + ' your piece, then the one you want to take.'
                                  : selected === 'c2'
                                    ? 'Which black piece is in a straight line?'
                                    : 'That’s your king. Look for the castle-shaped rook.'}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      )}
                      {failed && (
                        <Verdict key={pulse} right={false} title="Try another move">
                          {t.feedback}
                        </Verdict>
                      )}
                      {h?.words && (
                        <Verdict right={false} title={t.hint === 4 ? 'Here’s the move' : 'A clue'}>
                          {h.words}
                        </Verdict>
                      )}
                      {l.test && choices.length > 0 && !selected && !t.hint && !t.numbered && (
                        <button
                          className="number-help"
                          onClick={() => {
                            cue('hint', p.prefs)
                            save(
                              { helped: true, numbered: true, feedback: '', attempt: '', lines: [] },
                              t.missed || t.helped ? {} : { attempts: mark('hinted') },
                            )
                          }}
                        >
                          <Zap size={17} /> Practise with numbers
                        </button>
                      )}
                      <Hints level={t.hint || 0} hint={hint} />
                    </>
                  )}
                </>
              )}
              {(lead.replay || explainButton || (!l.test && !failed && !t.hint && !selected)) && (
                <div className="lesson-context">
                  {lead.replay}
                  {explainButton}
                  {((answered && chosen) || (!l.test && !failed && !t.hint && !selected)) && !decoding && (
                    <button className="film-link" onClick={openDetail}>
                      <BookOpen /> {detailTitle}
                    </button>
                  )}
                </div>
              )}
              {first && (
                <div className="rook-guide">
                  <RookGuide part={part} setPart={selectPart} />
                </div>
              )}
              {i > 0 && readMove}
            </>
          )}
          {!scene && !decoding && (
            <button
              type="button"
              aria-label="Practise this position"
              className="studio-launch"
              onClick={() => {
                select('')
                over('')
                setPractice(true)
                cue('step', p.prefs)
              }}
            >
              <span>
                <Dumbbell />
              </span>
              <span>Practise this position</span>
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      )}
    </Stage>
  )
}
