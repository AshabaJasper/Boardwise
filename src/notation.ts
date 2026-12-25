import { Chess, DEFAULT_POSITION, SQUARES, type Square } from 'chess.js'
import { apply, other, replay } from './match'

export type Tree = {
  id: string
  title: string
  fen: string
  lines: string[][]
  line: number
  cursor: number
  notes: Record<string, string>
  arrows: Record<string, string[]>
  tags: Record<string, string>
}
const validResult = /^(?:1-0|0-1|1\/2-1\/2|\*)$/
const bounds = { moves: 1000, lines: 80, nodes: 3200, nesting: 28, text: 250000 }
export function checkPosition(text: string) {
  const fen = text.trim().replace(/\s+/g, ' ')
  if (
    fen.length > 120 ||
    !/^[pnbrqkPNBRQK1-8/]+ [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d{1,6} \d{1,6}$/.test(fen)
  )
    throw Error('Use a six-field FEN including the active colour and move numbers.')
  const b = new Chess(fen),
    turn = b.turn(),
    waiting = other(turn)
  const king = b.findPiece({ color: waiting, type: 'k' })[0]
  if (b.isAttacked(king, turn)) throw Error('The side that just moved cannot leave its king in check.')
  const [, , rights, ep] = fen.split(' ')
  for (const color of ['w', 'b'] as const) {
    const rank = color === 'w' ? '1' : '8'
    const units = b
      .board()
      .flat()
      .filter((p) => p?.color === color)
    if (units.length > 16 || units.filter((p) => p?.type === 'p').length > 8)
      throw Error('Too many pieces of one colour.')
    for (const [letter, file] of [
      ['K', 'h'],
      ['Q', 'a'],
    ]) {
      if (rights.includes(color === 'w' ? letter : letter.toLowerCase())) {
        const r = b.get((file + rank) as Square),
          k = b.get(('e' + rank) as Square)
        if (r?.type !== 'r' || r.color !== color || k?.type !== 'k' || k.color !== color)
          throw Error('Castling rights require the king and rook on their home squares.')
      }
    }
  }
  if (ep !== '-') {
    const pawn = b.get((ep[0] + (turn === 'w' ? '5' : '4')) as Square)
    if (
      pawn?.type !== 'p' ||
      pawn.color !== waiting ||
      b.get(ep as Square) ||
      b.get((ep[0] + (turn === 'w' ? '7' : '2')) as Square)
    )
      throw Error('The en passant square must be behind the pawn that just advanced two squares.')
  }
  return b.fen()
}
export function tree(
  fen: string = DEFAULT_POSITION,
  moves: string[] = [],
  cursor = moves.length,
  title = 'Analysis board',
): Tree {
  const start = checkPosition(fen)
  replay(start, moves)
  return {
    id: crypto.randomUUID(),
    title,
    fen: start,
    lines: [moves],
    line: 0,
    cursor: Math.max(0, Math.min(moves.length, Math.floor(cursor))),
    notes: {},
    arrows: {},
    tags: {},
  }
}
export function prefix(t: Tree) {
  return t.lines[t.line].slice(0, t.cursor)
}
export function key(t: Tree) {
  return prefix(t).join(' ')
}
export function position(t: Tree) {
  return replay(t.fen, prefix(t)).board.fen()
}
function starts(line: string[], pre: string[]) {
  return pre.every((u, i) => line[i] === u)
}
export function branch(t: Tree, add: string[], forceBranch = false): Tree {
  const pre = prefix(t),
    path = [...pre, ...add],
    current = t.lines[t.line]
  if (path.length > bounds.moves)
    throw Error('Start a new study from this FEN to continue beyond 1,000 half-moves.')
  replay(t.fen, path)
  if (starts(current, path)) return { ...t, cursor: path.length }
  const found = t.lines.findIndex((line) => starts(line, path))
  if (found >= 0) return { ...t, line: found, cursor: path.length }
  const lines = t.lines.slice()
  let line = t.line
  if (pre.length === current.length && !forceBranch) {
    lines[line] = path
  } else {
    if (lines.length >= bounds.lines)
      throw Error('This study already has 80 lines. Start a new one from here.')
    line = lines.push(path) - 1
  }
  return { ...t, lines, line, cursor: path.length }
}
export function editPlacement(placement: string, square: string, piece: string) {
  const idx = SQUARES.indexOf(square as Square)
  const cells = placement
    .replace(/\//g, '')
    .replace(/[1-8]/g, (s) => '.'.repeat(+s))
    .split('')
  if (idx < 0 || cells.length !== 64 || !/^[pnbrqkPNBRQK.]$/.test(piece)) throw Error('Invalid board edit.')
  cells[idx] = piece
  return Array.from({ length: 8 }, (_, i) =>
    cells
      .slice(i * 8, i * 8 + 8)
      .join('')
      .replace(/\.+/g, (d) => String(d.length)),
  ).join('/')
}

// The library's PGN loader intentionally reads only the main line. Tokenise the
// variation tree here and ask chess.js to resolve every single SAN move.
export function parsePgn(input: string): Tree {
  if (!input.trim() || input.length > bounds.text || input.includes('\0'))
    throw Error('Choose one nonempty PGN under 250,000 characters.')
  let source = input.trim()
  const tags: Record<string, string> = {}
  const header = /^\[([A-Za-z][A-Za-z0-9_]{0,39})\s+"((?:[^"\\\r\n]|\\["\\]){0,1024})"\s*\]\s*/
  while (source.startsWith('[')) {
    const m = source.match(header)
    if (!m || Object.keys(tags).length > 80) throw Error('Malformed or excessive PGN headers.')
    if (!['constructor', 'prototype', '__proto__'].includes(m[1]))
      tags[m[1]] = m[2].replace(/\\(["\\])/g, '$1')
    source = source.slice(m[0].length)
  }
  if (tags.SetUp === '1' && !tags.FEN) throw Error('PGN is missing its custom starting FEN.')
  if (tags.Result && !validResult.test(tags.Result)) throw Error('Invalid PGN result.')
  const title =
    tags.White && tags.Black && (tags.White !== '?' || tags.Black !== '?')
      ? tags.White + ' vs ' + tags.Black
      : tags.Event || 'Imported game'
  const t = tree(tags.FEN || DEFAULT_POSITION, [], 0, title.slice(0, 130))
  t.tags = tags
  const lexer = /\s+|\{[^}]*\}|;[^\n\r]*|\(|\)|\d+\.{1,3}|\.\.\.|\$\d+|[^\s(){};$]+/gy
  let index = 0,
    nodes = 0,
    ended = false
  type State = { b: Chess; line: string[]; start: number }
  let s: State = { b: new Chess(t.fen), line: t.lines[0], start: 0 }
  const stack: State[] = []
  while (index < source.length) {
    const m = lexer.exec(source)
    if (!m || m.index !== index) throw Error('Could not parse PGN near character ' + index + '.')
    index = lexer.lastIndex
    const tok = m[0]
    if (/^(?:\s+|\d+\.{1,3}|\.\.\.|\$\d+|[!?]+)$/.test(tok)) continue
    if (tok[0] === '{' || tok[0] === ';') {
      const k = s.line.join(' ')
      const note = tok
        .slice(1, tok[0] === '{' ? -1 : undefined)
        .replace(/\[%cal ([^\]]*)\]/g, (_, arrows: string) => {
          const list = arrows.split(',').filter((a) => /^[RGBY][a-h][1-8][a-h][1-8]$/.test(a))
          t.arrows[k] = list.slice(0, 24).map((a) => a.slice(1))
          return ''
        })
        .trim()
      if (note) t.notes[k] = [t.notes[k], note].filter(Boolean).join(' ')
      continue
    }
    if (ended) throw Error('Load one game at a time.')
    if (tok === '(') {
      if (!s.line.length || stack.length >= bounds.nesting || t.lines.length >= bounds.lines)
        throw Error('Invalid or excessive PGN nesting.')
      const line = s.line.slice(0, -1)
      stack.push(s)
      t.lines.push(line)
      s = { b: replay(t.fen, line).board, line, start: line.length }
    } else if (tok === ')') {
      const prev = stack.pop()
      if (!prev || s.line.length <= s.start) throw Error('Unexpected or empty PGN variation.')
      s = prev
    } else if (validResult.test(tok)) {
      if (stack.length) throw Error('Game result inside a variation.')
      if (tags.Result && tags.Result !== tok) throw Error('The PGN result differs from its header.')
      tags.Result = tok
      ended = true
    } else {
      if (++nodes > bounds.nodes || s.line.length >= bounds.moves) throw Error('This PGN has too many moves.')
      const san = tok
        .replace(/[!?]+$/, '')
        .replace(/^0-0-0/, 'O-O-O')
        .replace(/^0-0/, 'O-O')
      if (!/^[KQRBNOa-h1-8x=+#-]{1,12}$/.test(san) || san === '--')
        throw Error('Unrecognised move at half-move ' + (s.line.length + 1) + '.')
      try {
        const m = s.b.move(san, { strict: true })
        if (m.from === m.to) throw Error('Null move')
        s.line.push(m.lan)
      } catch {
        throw Error('Illegal PGN move ' + san + ' at half-move ' + (s.line.length + 1) + '.')
      }
    }
  }
  if (stack.length) throw Error('Unclosed PGN variation.')
  if (!nodes && !tags.FEN && !ended) throw Error('No game found. Use FEN to load a single position.')
  return t
}
export function writePgn(t: Tree) {
  const result = t.tags.Result || '*'
  const tags: Record<string, string> = {
    Event: t.title,
    Site: '?',
    Date: '????.??.??',
    Round: '?',
    White: '?',
    Black: '?',
    Result: result,
    ...t.tags,
  }
  if (t.fen !== DEFAULT_POSITION) {
    tags.FEN = t.fen
    tags.SetUp = '1'
  } else {
    delete tags.FEN
    delete tags.SetUp
  }
  const header = Object.entries(tags)
    .map(
      ([k, v]) =>
        '[' +
        k +
        ' "' +
        String(v)
          .replace(/["\\]/g, (a) => '\\' + a)
          .replace(/[\r\n]/g, ' ') +
        '"]',
    )
    .join('\n')
  function comment(k: string) {
    const arrows = t.arrows[k] || []
    const note = (t.notes[k] || '').replace(/\{/g, '(').replace(/\}/g, ')')
    const text = [arrows.length ? '[%cal ' + arrows.map((a) => 'G' + a).join(',') + ']' : '', note]
      .filter(Boolean)
      .join(' ')
    return text ? '{' + text + '}' : ''
  }
  // Only recurse into alternatives. A long game without variations uses one frame.
  function variation(b: Chess, path: string[], lines: string[][]): string {
    const text: string[] = []
    let first = true
    while (true) {
      const groups = new Map<string, string[][]>()
      for (const line of lines) {
        const u = line[path.length]
        if (!u) continue
        if (!groups.has(u)) groups.set(u, [])
        groups.get(u)!.push(line)
      }
      const [[u, main] = [], ...alts] = [...groups]
      if (!u || !main) break
      const num = b.moveNumber(),
        start = b.fen()
      if (b.turn() === 'w') text.push(num + '.')
      else if (first || text.at(-1)?.endsWith(')')) text.push(num + '...')
      text.push(apply(b, u).san)
      const note = comment([...path, u].join(' '))
      if (note) text.push(note)
      for (const [, group] of alts) text.push('(' + variation(new Chess(start), path.slice(), group) + ')')
      path.push(u)
      lines = main
      first = false
    }
    return text.join(' ')
  }
  return (
    header +
    '\n\n' +
    [comment(''), variation(new Chess(t.fen), [], t.lines), result].filter(Boolean).join(' ')
  )
}
