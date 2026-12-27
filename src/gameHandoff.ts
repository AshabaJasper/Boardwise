import { compare, type Finding } from './analysis'
import type { SearchResult } from './desk'
import { applyGames, captureGames, mergeGames, parseGames } from './gameArchive'
import { apply, replay, type Game } from './match'
import type { OwlMemory } from './owlMemory'
import { patternFor } from './patternFacts'
import { localGames, windowSize, type GameCache } from './personalPlan'
import { comparable, reviewTurns } from './reviewCoach'

// Carry the searches for the exact turns, never study text or arbitrary engine
// output. A turn's board, player, move number and explanation are reconstructed.
type Score = Omit<SearchResult, 'best'>
type Turn = { i: number; candidate: Score; actual: Score; rep?: string }
type Bundle = { id: string; turns: Turn[] }
export type Handoff = { finishedGames?: Game[]; gameTurns?: Bundle[] }
type WithMemory = Handoff & { owlMemory?: OwlMemory }

function score(line: Score): Score {
  const { depth, pv, cp, mate } = line
  if (!Number.isInteger(depth) || depth < 6 || depth > 9 || !Array.isArray(pv) || !pv.length)
    throw Error('Incomplete turn')
  const moves = pv.slice(0, 5)
  if (moves.some((m) => typeof m !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))
    throw Error('Bad line')
  if (Number.isInteger(cp) && Math.abs(cp!) <= 100_000 && mate == null) return { depth, pv: moves, cp }
  if (Number.isInteger(mate) && mate && Math.abs(mate) <= 2048 && cp == null)
    return { depth, pv: moves, mate }
  throw Error('Bad score')
}

function line(fen: string, value: Score): SearchResult {
  const safe = score(value)
  const board = replay(fen, []).board
  for (const move of safe.pv) apply(board, move)
  return { best: safe.pv[0], ...safe }
}

const verified = new Map<string, Finding>()
function readTurn(game: Game, turn: Turn): Finding {
  const { i } = turn
  if (!Number.isInteger(i) || i < 0 || i >= game.moves.length) throw Error('Invalid turn')
  const a = score(turn.actual),
    b = score(turn.candidate)
  const key = JSON.stringify([game.fen, game.side, game.moves.slice(0, i + 1), a, b])
  const prior = verified.get(key)
  if (prior) return prior
  const board = replay(game.fen, game.moves, i).board
  const fen = board.fen(),
    side = board.turn()
  const actual = line(fen, a),
    candidate = line(fen, b)
  const raw = {
    i,
    fen,
    side,
    move: game.moves[i],
    actual,
    candidate,
    num: board.moveNumber() + (side === 'w' ? '.' : '…'),
    label: '',
    significance: 0,
  }
  if (side !== game.side || !comparable(raw)) throw Error('Wrong player or line')
  const f = compare(raw)
  if (!f.significance) throw Error('No comparison')
  if (verified.size >= windowSize * 9) verified.delete(verified.keys().next().value!)
  verified.set(key, f)
  return f
}

function canonical(game: Game, raw: Turn[], memory?: OwlMemory): Bundle | undefined {
  if (!Array.isArray(raw) || !raw.length || raw.length > 3) return
  const turns: Turn[] = []
  for (const t of raw) {
    try {
      const f = readTurn(game, t)
      if (turns.some((x) => x.i === t.i)) continue
      const topic = patternFor(f)
      const rep = topic && memory?.reps.find((r) => r.id === t.rep && r.topic === topic)
      turns.push({
        i: f.i,
        candidate: score(f.candidate!),
        actual: score(f.actual!),
        ...(rep ? { rep: rep.id } : {}),
      })
    } catch {
      // Keep the legal game. Without usable analysis the device scans it locally.
    }
  }
  if (turns.length) return { id: game.id, turns: turns.sort((a, b) => a.i - b.i) }
}

function pack(game: Game, cache?: GameCache): Bundle | undefined {
  const entry = cache?.find((c) => c?.id === game.id)
  if (!entry) return
  const turns: Turn[] = []
  for (const f of entry.moments ?? entry.points.map((x) => x.finding)) {
    try {
      if (!f.candidate || !f.actual) continue
      const rep = entry.points.find((pt) => pt.finding.i === f.i)?.rep
      const t = { i: f.i, candidate: score(f.candidate), actual: score(f.actual), rep }
      if (readTurn(game, t).fen === f.fen) turns.push(t)
    } catch {
      /* A stale local cache never blocks game sync. */
    }
  }
  return { id: game.id, turns }
}

function bundles(games: Game[], memory: OwlMemory | undefined, a: Bundle[] = [], b: Bundle[] = []): Bundle[] {
  const rows: Bundle[] = []
  for (const game of games.filter((g) => g.moves.length).slice(-windowSize)) {
    const options = [a, b].flatMap((list) => {
      if (!Array.isArray(list) || list.length > windowSize) return []
      const input = list.find((item) => item?.id === game.id)
      const item = input && canonical(game, input.turns, memory)
      return item ? [item] : []
    })
    if (!options.length) continue
    const best = options.sort(
      (x, y) => y.turns.length - x.turns.length || (JSON.stringify(x) < JSON.stringify(y) ? 1 : -1),
    )[0]
    // A later solo solve can upgrade an assisted retry on the paired device.
    for (const t of best.turns) {
      const ids = options.map((x) => x.turns.find((s) => s.i === t.i)?.rep)
      const rep = memory?.reps.findLast(
        (r) => ids.includes(r.id) && r.topic === patternFor(readTurn(game, t)),
      )
      if (rep) t.rep = rep.id
    }
    rows.push(best)
  }
  return rows
}

// Reserve space for the existing training record in the 3.9 MB encoded
// envelope. Reduce only the transmitted archive, never the local history.
function attach<T extends { owlMemory?: OwlMemory }>(
  core: T,
  games: Game[],
  a?: Bundle[],
  b?: Bundle[],
): T & Handoff {
  if (!games.length) return core
  const gameTurns = bundles(games, core.owlMemory, a, b)
  const extra = gameTurns.length ? { gameTurns } : {}
  const available = 2_900_000 - new TextEncoder().encode(JSON.stringify({ ...core, ...extra })).length - 30
  const finishedGames = mergeGames(games, [], available)
  if (!finishedGames.length) return core
  const keep = gameTurns.filter((item) => finishedGames.some((g) => g.id === item.id))
  return { ...core, finishedGames, ...(keep.length ? { gameTurns: keep } : {}) }
}

export function captureHandoff<T extends { owlMemory?: OwlMemory }>(
  core: T,
  p: { games?: Game[]; owlCache?: GameCache },
) {
  const games = captureGames(p.games)
  const turns = games
    .filter((g) => g.moves.length)
    .slice(-windowSize)
    .flatMap((g) => pack(g, p.owlCache) ?? [])
  return attach(core, games, turns)
}
export function readHandoff<T extends { owlMemory?: OwlMemory }>(core: T, p: Record<string, any>) {
  return attach(core, parseGames(p.finishedGames), p.gameTurns)
}
export function mergeHandoff<T extends { owlMemory?: OwlMemory }>(core: T, a: Handoff, b: Handoff) {
  return attach(core, mergeGames(a.finishedGames, b.finishedGames), a.gameTurns, b.gameTurns)
}

export function applyHandoff(
  p: { game?: Game | null; games?: Game[]; owlCache?: GameCache },
  data: WithMemory,
) {
  if (!data.finishedGames?.length) return {}
  const live = p.game && !p.game.result ? p.game.id : null
  const games = applyGames(
    p.games ?? [],
    data.finishedGames.filter((g) => g.id !== live),
  )
  const result: { games?: Game[]; owlCache?: GameCache } = {}
  if (games !== p.games) result.games = games
  const recent = localGames(games)
  const cache = (p.owlCache ?? []).filter((c) => recent.some((g) => g.id === c.id))
  for (const entry of data.gameTurns ?? []) {
    const game = recent.find((g) => g.id === entry.id)
    if (!game || game.id === live) continue
    const moments = reviewTurns(entry.turns.map((t) => readTurn(game, t)))
    const points: GameCache[number]['points'] = []
    for (const finding of [...moments].sort((a, b) => b.significance - a.significance)) {
      const topic = patternFor(finding)
      if (!topic || points.some((p) => p.topic === topic)) continue
      const rep = entry.turns.find((t) => t.i === finding.i)?.rep
      points.push({ topic, finding, ...(rep ? { rep } : {}) })
    }
    const idx = cache.findIndex((c) => c.id === game.id)
    const item = { id: game.id, points, moments }
    if (idx < 0) cache.push(item)
    else cache[idx] = item
  }
  if (cache.length || p.owlCache?.length) result.owlCache = cache
  return result
}
