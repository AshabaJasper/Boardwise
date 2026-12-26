// Render the actual Stage and practice rooms. This entry is never bundled in
// the game. The solver is checked separately with the bundled engine.
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { Move, Square } from 'chess.js'
import { Desk, initial } from '../src/desk'
import { puzzles, replay, pieceNames, importedIds } from '../src/academy'
import Training from '../src/Training'
import { alternateMates } from './alternateMates'
import '../src/style.css'
import '../src/feedback.css'
import '../src/teaching.css'

const library = puzzles.filter((p) => !importedIds.has(p.id))
const cases = [...library.map((p) => ({ id: p.id, moves: p.moves })), ...alternateMates()]
const byId = new Map(library.map((x) => [x.id, x]))
const root = createRoot(document.querySelector('#root')!)
const batch = 30
export const ids = Array.from({ length: Math.ceil(cases.length / batch) }, (_, i) => i)
const profile = initial()
profile.prefs.motion = profile.prefs.lessonSound = false
const current = { current: null }
const nodes = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))
const button = (name: string) => nodes('button').find((e) => e.textContent.trim() === name)
const at = (sq: string) => document.querySelector<HTMLElement>('[data-square="' + sq + '"]')!
const click = (element: HTMLElement) => flushSync(() => element.click())
const routes = () => nodes('.route').map((n) => n.dataset.move!)
const original = (m: Move) => m.from + m.to
function castle(m: Move) {
  const rank = m.to[1]
  return m.isKingsideCastle()
    ? ['h' + rank + 'f' + rank]
    : m.isQueensideCastle()
      ? ['a' + rank + 'd' + rank]
      : []
}

function render(page: string, data: any) {
  const p = { ...profile, calcExplained: true, page, train: { [page]: data } }
  const set = (patch: any) => Object.assign(p, patch)
  flushSync(() =>
    root.render(
      <Desk.Provider value={{ p, set, current } as any}>
        <Training />
      </Desk.Provider>,
    ),
  )
  return p
}

function row(id: string, moves: string[], page: string, variant: boolean) {
  const x = byId.get(id)!
  const b = replay(x.fen, moves)
  const m = b.history({ verbose: true }).at(-1)!
  const label = id + ' ' + page + ' ' + moves.join(' ')
  function check(ok: unknown, what: string) {
    if (!ok) throw new Error(label + ' — ' + what)
  }
  const data = {
    id,
    moves,
    length: (x.moves.length + 1) / 2,
    mode: 'guided',
    cursor: moves.length,
    submitted: true,
    evaluation: 'Unsure',
    outcome: 'independent',
    alternative: variant,
    line: variant ? moves : undefined,
    // A legacy save may have cached text for the wrong variation.
    why: 'STALE',
    feedback: 'STALE',
    earlier: 'STALE',
  }
  if (variant && page === 'puzzles') {
    const before = moves.slice(0, -1)
    const p = render(page, { id, moves: before })
    click(at(m.from))
    click(at(m.to))
    if (m.promotion) click(button(pieceNames[m.promotion])!)
    const saved = p.train.puzzles
    check(
      saved.moves.join(' ') === moves.join(' ') && saved.alternative && saved.outcome === 'independent',
      'alternate not accepted',
    )
  }
  render(page, data)
  const squares = nodes('.board .sq')
  check(squares.length === 64, 'missing board')
  const cells = new Map(squares.map((el) => [el.dataset.square!, el]))
  const board = b.board().flat().filter(Boolean)
  check(nodes('.board .sq img').length === board.length, 'piece count')
  for (const p of board)
    check(
      cells.get(p!.square)?.querySelector('img')?.getAttribute('src') === './' + p!.color + p!.type + '.svg',
      'piece on ' + p!.square,
    )
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const checks = b.attackers(king, m.color).map((s) => s + king)
  const motion = [original(m), ...castle(m)]
  const positions = squares.map((el) => el.dataset.square)
  const square = (x: number, y: number) => positions[Math.floor(y / 100) * 8 + Math.floor(x / 100)]
  function verify(caption: string) {
    const note = document.querySelector('.practice-guide')?.textContent || ''
    check(note && !note.includes('STALE'), caption + ' missing or stale caption')
    for (const sq of note.match(/[a-h][1-8]\b/g) || []) {
      const cell = cells.get(sq)!
      check(
        cell.classList.contains('hint') || cell.querySelector('.square-trace'),
        caption + ' unmarked ' + sq + ' ' + note,
      )
    }
    for (const route of nodes('.route')) {
      const u = route.dataset.move!,
        from = u.slice(0, 2) as Square,
        to = u.slice(2) as Square
      if (!motion.includes(u)) {
        const pc = b.get(from)
        check(pc && b.attackers(to, pc.color).includes(from), caption + ' impossible attack ' + u)
      }
      const tip = route.querySelector<SVGGraphicsElement>('.route-head')!.transform.baseVal.getItem(0).matrix
      const tail = route.querySelector<SVGPathElement>('.draw-arrow')!.getPointAtLength(0)
      check(square(tip.e, tip.f) === to && square(tail.x, tail.y) === from, caption + ' arrow placement ' + u)
    }
    for (const u of checks) check(routes().includes(u), 'missing check ' + u)
    return note
  }
  const note = verify('result')
  for (const u of motion) check(routes().includes(u), 'missing last move ' + u)
  if (variant)
    check(
      note.includes('Another mate!') ||
        document.querySelector('.puzzle-session h2')?.textContent === 'Another mate!',
      'alternate score',
    )
  if (page === 'puzzles') {
    click(button('Why this move worked')!)
    verify('effect')
  }
}

export function audit(index: number) {
  const stats = { puzzles: 0, calculation: 0, alternateMates: 0 }
  for (const [j, c] of cases.slice(index * batch, (index + 1) * batch).entries()) {
    const variant = index * batch + j >= library.length
    row(c.id, c.moves, 'puzzles', variant)
    stats.puzzles++
    row(c.id, c.moves, 'lab', variant)
    stats.calculation++
    if (variant) stats.alternateMates++
  }
  return stats
}
