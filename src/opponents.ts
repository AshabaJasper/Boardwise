import { Chess, DEFAULT_POSITION, type PieceSymbol } from 'chess.js'
import { type Game, type Opponent, winner } from './match'

export const rivals: Record<Opponent, { piece: PieceSymbol; advice: string }> = {
  Easy: { piece: 'p', advice: 'Makes mistakes. Look for a piece you can take safely.' },
  Casual: { piece: 'n', advice: 'Sees simple threats. Try attacking two pieces at once.' },
  Club: { piece: 'b', advice: 'Plans a few moves ahead. Keep your pieces defended.' },
  Hard: { piece: 'r', advice: 'Spots loose pieces quickly. Check the reply before you move.' },
  Expert: { piece: 'q', advice: 'Searches for deeper tactics. Watch for attacks on your king.' },
  Grandmaster: { piece: 'k', advice: 'Stockfish 19 at maximum skill. An unrated challenge.' },
}

export function opponentRecord(games: Game[], level: Opponent) {
  const record = { wins: 0, draws: 0, losses: 0 }
  for (const g of games) {
    if (!g.result || g.mode === 'cousin' || g.level !== level) continue
    if (g.result === '1/2-1/2') record.draws++
    else if (g.result === winner(g.side)) record.wins++
    else record.losses++
  }
  return record
}

type Group = 'Openings' | 'Tactics' | 'Endgames'

export type MatchStart = {
  id: string
  name: string
  group: Group
  goal: string
  fen: string
  line?: string
}

// Build the preview and game from one position. The setup moves are never
// added to the player's score sheet, clock history, or takeback stack.
function setup(id: string, name: string, line: string, goal: string, group: Group = 'Openings'): MatchStart {
  const board = new Chess()
  for (const san of line.split(' ')) board.move(san, { strict: true })
  return { id, name, group, goal, fen: board.fen(), line }
}

export const matchStarts: MatchStart[] = [
  setup(
    'italian',
    'Italian Game',
    'e4 e5 Nf3 Nc6 Bc4 Bc5',
    'Both bishops aim at pawns near the kings. Can you castle safely?',
  ),
  setup(
    'scotch',
    'Scotch Game',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4',
    'The white knight stands on d4. Count its attackers and defenders.',
  ),
  setup(
    'spanish',
    'Ruy Lopez',
    'e4 e5 Nf3 Nc6 Bb5 a6',
    'The a6 pawn attacks the bishop. What changes if White trades it for the knight?',
  ),
  setup(
    'four',
    'Four Knights',
    'e4 e5 Nf3 Nc6 Nc3 Nf6',
    'All four knights are out. Find a job for a bishop.',
  ),
  setup(
    'sicilian',
    'Sicilian Defence',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6',
    'The f6 knight attacks e4. How can White protect the pawn?',
  ),
  setup(
    'french',
    'French Defence',
    'e4 e6 d4 d5 e5 c5',
    'The pawns lock the centre. Look for a way to break the chain.',
  ),
  setup(
    'caro',
    'Caro-Kann Defence',
    'e4 c6 d4 d5 e5 Bf5',
    'Look along the bishop’s diagonal from f5. Which white pawn is in its sights?',
  ),
  setup(
    'scandinavian',
    'Scandinavian Defence',
    'e4 d5 exd5 Qxd5 Nc3',
    'The knight on c3 attacks the queen. Find her safe squares.',
  ),
  setup(
    'gambit',
    'Queen’s Gambit Declined',
    'd4 d5 c4 e6 Nc3 Nf6',
    'Count how many pieces attack or defend the pawn on d5.',
  ),
  setup(
    'slav',
    'Slav Defence',
    'd4 d5 c4 c6 Nf3 Nf6',
    'Black’s c6 pawn guards d5. How can White add pressure?',
  ),
  setup(
    'indian',
    'King’s Indian Defence',
    'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6',
    'White has more space. Look for a way Black can challenge the centre.',
  ),
  setup(
    'london',
    'London System',
    'd4 d5 Nf3 Nf6 Bf4 e6',
    'The white bishop is already out. Which pieces still need to move?',
  ),
  setup(
    'mate-threat',
    'Stop the quick mate',
    'e4 e5 Bc4 Nc6 Qh5',
    'Black must stop White’s queen and bishop from combining on f7.',
    'Tactics',
  ),
  setup(
    'two-knights',
    'Counterattack in the centre',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5',
    'White wants f7, but Black’s last move attacks the bishop.',
    'Tactics',
  ),
  setup(
    'knight-dive',
    'The tempting pawn',
    'e4 e5 Nf3 Nc6 Bc4 Nd4',
    'Black has left e5 unguarded. What might happen if the knight takes it?',
    'Tactics',
  ),
  {
    id: 'pawn-race',
    name: 'Pawn race',
    group: 'Endgames',
    fen: '5k2/8/8/7p/P7/8/8/2K5 w - - 0 1',
    goal: 'Count the steps until each pawn can become a queen. Can a king catch one?',
  },
  {
    id: 'two-rooks',
    name: 'Rook showdown',
    group: 'Endgames',
    fen: '7r/3k4/8/P7/7p/8/4K3/R7 w - - 0 1',
    goal: 'Each rook supports a pawn from behind. Try stopping the other pawn first.',
  },
  {
    id: 'minor-pieces',
    name: 'Bishop against knight',
    group: 'Endgames',
    fen: '8/4kpp1/2n4p/8/8/5B1P/4KPP1/8 b - - 0 1',
    goal: 'The knight jumps and the bishop stays on one colour. Which pawns are vulnerable?',
  },
]

export function shuffleStart(current: string, games: Game[], random = Math.random) {
  const pool = matchStarts.filter((s) => s.fen !== current)
  const recent = new Set(games.slice(-10).map((g) => g.fen))
  const fresh = pool.filter((s) => !recent.has(s.fen))
  const choices = fresh.length ? fresh : pool
  return choices[Math.floor(random() * choices.length)]
}

export function startAt(id: string, from?: string): string {
  if (id === 'custom' && from) return from
  return matchStarts.find((s) => s.id === id)?.fen || DEFAULT_POSITION
}
