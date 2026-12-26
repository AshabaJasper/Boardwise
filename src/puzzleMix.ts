import type { Attempt, Puzzle } from './academy'

type SetInfo = {
  name: string
  prompt: string
  matches: (x: Puzzle) => boolean
}
const tagged =
  (...tags: string[]) =>
  (x: Puzzle) =>
    tags.some((t) => x.themes?.includes(t))

// A position may teach several skills. Each set counts distinct positions once.
export const puzzleSets = {
  mixed: {
    name: 'Mixed',
    prompt: 'Try a check, capture or threat.',
    matches: () => true,
  },
  quick: {
    name: 'Quick wins',
    prompt: 'What can you win quickly?',
    matches: (x: Puzzle) => !!x.rating && x.rating <= 950 && x.moves.length <= 3,
  },
  mate: {
    name: 'Checkmate',
    prompt: 'Can you check the king and seal every exit?',
    matches: tagged('mate'),
  },
  tactics: {
    name: 'Forks & pins',
    prompt: 'Look for a fork or a pin in the combination.',
    matches: tagged('fork', 'pin'),
  },
  defence: {
    name: 'Defence',
    prompt: 'Stop their biggest threat.',
    matches: tagged('defensiveMove'),
  },
  pawns: {
    name: 'Pawns',
    prompt: 'Which pawn matters most in this position?',
    matches: tagged('advancedPawn', 'promotion', 'underPromotion', 'pawnEndgame', 'enPassant'),
  },
  opening: {
    name: 'Openings',
    prompt: 'Spot an undefended piece or an exposed king.',
    matches: tagged('opening'),
  },
  endgame: {
    name: 'Endgames',
    prompt: 'Where can your remaining pieces make a difference?',
    matches: tagged('endgame'),
  },
  deep: {
    name: 'Long lines',
    prompt: 'What could they play after your first move?',
    matches: (x: Puzzle) => x.moves.length >= 7,
  },
} satisfies Record<string, SetInfo>
export type PuzzleSet = keyof typeof puzzleSets
export const setNames = Object.keys(puzzleSets) as PuzzleSet[]

const motifs = [
  'underPromotion',
  'enPassant',
  'castling',
  'defensiveMove',
  'skewer',
  'pin',
  'fork',
  'hangingPiece',
  'discoveredCheck',
  'discoveredAttack',
  'quietMove',
  'promotion',
  'capturingDefender',
  'sacrifice',
  'deflection',
  'doubleCheck',
  'advancedPawn',
  'backRankMate',
  'mateIn1',
  'mateIn2',
  'mate',
  'trappedPiece',
  'opening',
  'endgame',
  'middlegame',
]
// Library entries never change. Resolve each position’s main motif just once.
const signatures = new WeakMap<Puzzle, string>()
export function signature(x: Puzzle) {
  let skill = signatures.get(x)
  if (!skill) {
    skill = motifs.find((t) => x.themes?.includes(t)) || 'mixed'
    signatures.set(x, skill)
  }
  return skill
}

const recentLimit = 64
const shortlist = 22
const stages = ['opening', 'middlegame', 'endgame']
export function rememberPuzzles(history: string[] = [], ...ids: (string | undefined)[]) {
  return [
    ...history.filter((id) => !ids.includes(id)),
    ...new Set(ids.filter((id): id is string => !!id)),
  ].slice(-recentLimit)
}

// Pick a pace near the learner, with occasional easier and harder positions.
// The last displayed positions also count, even if the player switched sets
// without attempting a move. Changing sets alone never records a mistake.
export function rotatePuzzles(
  pool: Puzzle[],
  all: Map<string, Puzzle>,
  attempts: Attempt[],
  history: string[] = [],
  current?: string,
) {
  const rated = attempts.filter((a) => a.kind === 'puzzle' && all.has(a.id))
  const recent = rememberPuzzles(
    rated.slice(-recentLimit).map((a) => a.id),
    ...history,
    current,
  )
  const seen = new Set(rated.map((a) => a.id))
  const last = recent
    .slice(-4)
    .reverse()
    .map((id) => all.get(id))
    .filter((p): p is Puzzle => !!p)
  const lastSkills = last.map(signature)
  const previous = last[0]
  const count = rated.length + history.length
  const shift = [0, 90, -70, 45, 145, -25, 110][count % 7]
  const estimate = rated
    .filter((a) => a.outcome !== 'skipped')
    .slice(-20)
    .reduce((n, a) => {
      const r = all.get(a.id)?.rating
      return r ? n + (r - n) * 0.15 + (a.outcome === 'independent' ? 55 : -50) : n
    }, 600)
  const target = Math.max(500, Math.min(2700, estimate)) + shift
  const recentIndex = new Map(recent.map((id, i) => [id, i]))
  const previousStage = stages.filter((t) => previous?.themes.includes(t))
  const previousSide = previous && previous.fen[previous.fen.indexOf(' ') + 1]
  const score = (x: Puzzle) => {
    const index = recentIndex.get(x.id)
    const distance = Math.abs(target - (x.rating || target))
    const lastTime = lastSkills.length ? lastSkills.indexOf(signature(x)) : -1
    const sameSide = previousSide && x.fen[x.fen.indexOf(' ') + 1] === previousSide
    const sameLength = previous && x.moves.length === previous.moves.length
    const sameStage = previousStage.some((t) => x.themes.includes(t))
    // Preserve rating bounds while preferring a fresh motif, a different
    // colour and varied line lengths over a run of similar one-move mates.
    return (
      distance +
      (index !== undefined ? 10000 + index * 3500 : seen.has(x.id) ? 650 : 0) +
      (lastTime < 0 ? 0 : [330, 155, 85, 40][lastTime]) +
      (sameSide ? 170 : 0) +
      (sameLength ? 85 : 0) +
      (sameStage ? 35 : 0)
    )
  }
  // Keep only the best 22, inserting after ties to preserve library order.
  // Most positions miss the cutoff so don't allocate a score record for them.
  const best: { puzzle: Puzzle; score: number }[] = []
  for (const puzzle of pool) {
    const value = score(puzzle)
    if (best.length === shortlist && value >= best[shortlist - 1].score) continue
    let index = best.length
    while (index && best[index - 1].score > value) index--
    best.splice(index, 0, { puzzle, score: value })
    if (best.length > shortlist) best.pop()
  }
  return best.map((entry) => entry.puzzle)
}

// Random, personal and recall queues keep their exact membership. Shuffle
// within the untouched pool first, then revisit the oldest cards in a tiny set.
export function pickPuzzle(pool: Puzzle[], shuffle: boolean, history: string[] = [], random = Math.random) {
  if (!shuffle) return pool[0]
  const seen = new Set(history)
  const fresh = pool.filter((x) => !seen.has(x.id))
  if (fresh.length) return fresh[Math.floor(random() * fresh.length)]
  return pool.reduce<Puzzle | undefined>(
    (oldest, x) => (!oldest || history.indexOf(x.id) < history.indexOf(oldest.id) ? x : oldest),
    undefined,
  )
}
