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
    prompt: 'Look for checks, captures and threats. What can they do in reply?',
    matches: () => true,
  },
  quick: {
    name: 'Quick wins',
    prompt: 'One or two moves of your own. What can you win?',
    matches: (x: Puzzle) => !!x.rating && x.rating <= 950 && x.moves.length <= 3,
  },
  mate: {
    name: 'Checkmate',
    prompt: 'Can you check the king and cover every escape?',
    matches: tagged('mate'),
  },
  tactics: {
    name: 'Forks & pins',
    prompt: 'Can one piece attack two targets, or tie a defender to a more valuable piece?',
    matches: tagged('fork', 'pin'),
  },
  defence: {
    name: 'Defence',
    prompt: 'What is their biggest threat? Find a move that stops it.',
    matches: tagged('defensiveMove'),
  },
  pawns: {
    name: 'Pawns',
    prompt: 'Which pawn can break through or stop the other side?',
    matches: tagged('advancedPawn', 'promotion', 'underPromotion', 'pawnEndgame', 'enPassant'),
  },
  opening: {
    name: 'Openings',
    prompt: 'Look for a loose piece or an exposed king in the opening.',
    matches: tagged('opening'),
  },
  endgame: {
    name: 'Endgames',
    prompt: 'Only a few pieces remain. Which king or pawn needs attention?',
    matches: tagged('endgame'),
  },
  deep: {
    name: 'Long lines',
    prompt: 'Plan for at least four moves of your own. Start with the most forcing move.',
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
export function signature(x: Puzzle) {
  return motifs.find((t) => x.themes?.includes(t)) || 'mixed'
}

const recentLimit = 64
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
  const score = (x: Puzzle) => {
    const recentIndex = recent.lastIndexOf(x.id)
    const distance = Math.abs(target - (x.rating || target))
    const skill = signature(x)
    const lastTime = lastSkills.indexOf(skill)
    const sameSide = previous && x.fen.split(' ')[1] === previous.fen.split(' ')[1]
    const sameLength = previous && x.moves.length === previous.moves.length
    const sameStage =
      previous &&
      ['opening', 'middlegame', 'endgame'].some((t) => x.themes.includes(t) && previous.themes.includes(t))
    // Preserve rating bounds while preferring a fresh motif, a different
    // colour and varied line lengths over a run of similar one-move mates.
    return (
      distance +
      (recentIndex >= 0 ? 10000 + recentIndex * 3500 : seen.has(x.id) ? 650 : 0) +
      (lastTime < 0 ? 0 : [330, 155, 85, 40][lastTime]) +
      (sameSide ? 170 : 0) +
      (sameLength ? 85 : 0) +
      (sameStage ? 35 : 0)
    )
  }
  return pool
    .map((x) => ({ x, score: score(x) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 22)
    .map((s) => s.x)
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
