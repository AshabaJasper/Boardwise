import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Chess, type Move } from 'chess.js'
import { Desk, initial } from '../src/desk'
import { lessons, replay } from '../src/academy'
import { recall } from '../src/recall'
import { lessonFeedback } from '../src/lessonFeedback'
import { teachPlan } from '../src/teachPlan'
import { moveChoices } from '../src/round'
import Training from '../src/Training'
import '../src/style.css'
import '../src/first-move.css'
import '../src/feedback.css'
import '../src/teaching.css'
import '../src/journey.css'

const root = createRoot(document.querySelector('#root')!)
const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)]
const sq = (s: string) => all('.board .sq' + s).map((n) => n.dataset.square!)
const routes = () => all('.board .route').map((n) => n.dataset.move!)
const coords = (s: string) => s.match(/\b[a-h][1-8]\b/g) || []
const sorted = (values: string[]) => [...new Set(values)].sort().join(' ')
const endpoints = (m: Move) => {
  const paths = [m.from + m.to]
  const rank = m.from[1]
  if (m.isKingsideCastle()) paths.push('h' + rank + 'f' + rank)
  if (m.isQueensideCastle()) paths.push('a' + rank + 'd' + rank)
  return paths
}

export const ids = lessons.map((l) => l.id)
export function audit(id: string) {
  const lesson = lessons.find((l) => l.id === id)!
  const stats = {
    lessons: 1,
    moves: 0,
    replies: 0,
    questions: 0,
    wrongAnswers: 0,
    hints: 0,
    frames: 0,
    rehearsals: 0,
    results: 0,
    quizAnswers: 0,
  }
  let phase = ''
  const fail = (msg: string): never => {
    throw Error(id + ' ' + phase + ' — ' + msg)
  }
  function equal(actual: string[], expected: string[], name: string) {
    if (sorted(actual) !== sorted(expected)) fail(name + ' [' + actual + '] expected [' + expected + ']')
  }
  const click = (element?: HTMLElement) => flushSync(() => (element ?? fail('control missing')).click())
  const action = (s: string) =>
    click(all('button').find((n) => n.textContent.trim() === s || n.getAttribute('aria-label') === s))
  const current = { current: null }
  const profile = initial()
  profile.prefs.motion = profile.prefs.lessonSound = false
  let p: any
  const set = (patch: any) => {
    p = { ...p, ...patch }
  }
  function render(moves: string[], more = {}, moveFirst = false) {
    p = { ...profile, prefs: { ...profile.prefs, moveFirst }, train: { learn: { id, moves, ...more } } }
    flushSync(() =>
      root.render(
        <Desk.Provider value={{ p, set, current } as any}>
          <Training key={id} />
        </Desk.Provider>,
      ),
    )
  }
  function position(b: Chess) {
    if (sq('').length !== 64) fail('not a single board')
    equal(
      all('.board .sq img').map(
        (img) => img.parentElement!.dataset.square + ':' + img.getAttribute('src')!.slice(-6, -4),
      ),
      b
        .board()
        .flat()
        .flatMap((pc) => (pc ? [pc.square + ':' + pc.color + pc.type] : [])),
      'pieces',
    )
  }
  function pins(options: string[], wrong?: string) {
    equal(sq('.pinned-choice'), options, 'choices')
    options.forEach((s, i) => {
      const pin = document.querySelector('[data-square="' + s + '"] .answer-pin')
      if (pin?.textContent !== (wrong === s ? '×' : String(i + 1))) fail('pin ' + s)
    })
  }
  function solution(m: Move) {
    equal(routes(), [m.from + m.to], 'move arrow')
    // Read the SVG itself so a correct move id on a backwards or misplaced
    // arrow still fails, including on a flipped board.
    const head = document
      .querySelector<SVGGraphicsElement>('.route-head')!
      .transform.baseVal.getItem(0).matrix
    const tail = document.querySelector<SVGPathElement>('.draw-arrow')!.getPointAtLength(0)
    const at = (x: number, y: number) => sq('')[8 * Math.floor(y / 100) + Math.floor(x / 100)]
    if (at(head.e, head.f) !== m.to || at(tail.x, tail.y) !== m.from)
      fail('SVG endpoints do not match the actual move')
    equal(sq('.goal'), [m.to], 'destination')
    equal(sq(':is(.target,.capture)'), [], 'competing targets')
    if (all('.danger-route').length) fail('solution marked as danger')
    if (!m.captured && !all('.sq.goal img').length && !all('.goal-label').length)
      fail('empty goal needs address')
    if (m.isEnPassant() && sq(':is(.en-passant,.goal)').includes(m.to[0] + m.from[1]))
      fail('victim marked as target')
  }
  function film(m: Move) {
    action('Show me why')
    for (let j = 0; j < 3; j++) {
      const b = new Chess(j ? m.after : m.before)
      position(b)
      pins([])
      const text = document.querySelector('.lesson-film p')?.textContent ?? fail('no replay caption')
      const marks = [
        ...sq(':is(.hint,:has(.square-trace))'),
        ...routes().flatMap((u) => [u.slice(0, 2), u.slice(2)]),
      ]
      for (const s of coords(text)) if (!marks.includes(s)) fail('unmarked ' + s + ' in ' + text)
      if (j === 1) equal(routes(), endpoints(m), 'travel')
      if (j === 2)
        for (const route of routes()) {
          const from = route.slice(0, 2),
            to = route.slice(2)
          const piece = b.get(from)
          if (!piece || !b.attackers(to, piece.color).includes(from))
            fail('impossible attack ' + route + ' in ' + text)
        }
      stats.frames++
      click(all('.lesson-film .studio-controls .primary')[0])
    }
  }
  const moves: string[] = []
  for (const [i, step] of lesson.steps.entries()) {
    const label = 'ply ' + (i + 1) + ' ' + step.move
    phase = label + ' start'
    const b = replay(lesson.fen, moves)
    const plan = teachPlan(lesson, moves)
    const q = plan.choices!
    const m = new Chess(b.fen()).move(step.move)
    if (!lesson.test || step.auto) {
      render(moves)
      position(b)
      if (document.querySelector('.lesson-prompt h3')?.textContent !== q.prompt)
        fail('prompt missing ' + q.prompt)
      for (const option of [undefined, ...q.options.filter((o) => !o.correct)]) {
        if (option) {
          render(moves, { spot: option.square })
          stats.wrongAnswers++
        }
        pins(
          q.options.map((o) => o.square),
          option?.square,
        )
        const phaseName = step.auto ? 'predict' : 'spot'
        if (!document.querySelector('[data-lesson-phase="' + phaseName + '"] .lesson-check .action-cue'))
          fail('missing ' + phaseName + ' instruction')
        equal(routes(), [], 'unsolved arrows')
        equal(sq('.hint'), q.focus, 'question focus')
        equal(sq('.goal'), [], 'unsolved goals')
      }
      stats.questions++
      const spot = q.options.find((o) => o.correct)!.square
      render(moves, { spot })
      if (step.auto) {
        equal(routes(), [m.from + m.to], 'predicted reply')
        const reply = document.querySelector('.reply-preview')
        if (
          !reply ||
          !reply.textContent?.includes(m.from) ||
          !reply.textContent?.includes(m.to) ||
          !reply
            .querySelector('img')
            ?.getAttribute('src')
            ?.endsWith(m.color + m.piece + '.svg')
        )
          fail('preview does not match the predicted move')
        pins([])
      } else {
        const options = moveChoices(b.fen(), step)
        pins(options.map((o) => o.to))
        if (options.length) {
          if (!document.querySelector('[data-lesson-phase="play"] .quick-play .action-cue'))
            fail('missing play instruction')
          if (!sq('.hint').includes(m.from)) fail('numbered mover is missing')
          for (const s of coords(all('.quick-play h3')[0].textContent))
            if (!sq(':is(.hint,.pinned-choice)').includes(s)) fail('unmarked task ' + s)
          equal(routes(), [], 'stale answer')
        }
        action('Why that square?')
        equal(routes(), q.arrow ? [q.arrow] : [], 'answer explanation')
        equal(sq('.hint'), [...q.focus, spot], 'answer focus')
        pins([])
        action('Back to lesson')
      }
    }
    if (!step.auto) {
      stats.moves++
      phase = label + ' play'
      render(moves, {}, true)
      position(b)
      pins([])
      for (const s of coords(all('.move-task h3')[0]?.textContent || ''))
        if (!sq('.hint').includes(s)) fail('missing task ' + s)
      if (lesson.test && sq('.goal').length) fail('leaked answer')
      for (let hint = 1; hint <= 4; hint++) {
        phase = label + ' hint ' + hint
        render(moves, { hint, skipped: true })
        stats.hints++
        pins([])
        if (hint === 1)
          for (const s of coords(step.hint)) {
            if (lesson !== lessons[0] && lesson !== lessons[1] && !sq('.hint').includes(s))
              fail('missing clue ' + s)
          }
        if (hint === 2) equal(sq('.hint'), [m.from], 'piece')
        if (hint >= 3) solution(m)
      }
      click(document.querySelector<HTMLElement>('[data-square="' + m.from + '"]')!)
      equal(sq('.selected'), [m.from], 'selection')
      solution(m)
      action('Flip board')
      solution(m)
      action('Flip board')
      phase = label + ' practice'
      action('Practise this position')
      position(b)
      action('Show arrow')
      solution(m)
      stats.rehearsals++
      action('Back to lesson')
    } else stats.replies++
    moves.push(step.move)
    phase = label + ' film'
    render([...moves])
    film(m)
  }
  phase = 'result'
  const last = replay(lesson.fen, moves)
  position(last)
  const m = last.history({ verbose: true }).at(-1)!
  const k = last.findPiece({ type: 'k', color: last.turn() })[0]
  equal(routes(), [...endpoints(m), ...last.attackers(k, m.color).map((s) => s + k)], 'result arrows')
  stats.results++
  const [question, right, wrong] = lesson.quiz || recall[id]
  for (const quizAnswer of [undefined, wrong, right]) {
    render(moves, { quizAnswer })
    if (
      quizAnswer !== right &&
      !document.querySelector('.lesson-quiz .bonus-label')?.textContent?.includes('Optional')
    )
      fail('missing optional check label')
    const text = quizAnswer ? lessonFeedback(lesson, quizAnswer === right) : question
    if (!document.querySelector('.pane')!.textContent.includes(text)) fail('missing explanation ' + text)
    for (const s of coords(text)) if (!sq('.hint').includes(s)) fail('unmarked quiz square ' + s)
    if (quizAnswer) stats.quizAnswers++
  }
  return stats
}
