import { Chess, type Move } from 'chess.js'

export type BoardLine = { fen: string; history: Move[] }

// These snapshots are for display only. Adjudication still replays the full game,
// including repetition history. Never mutate an earlier render's line.
export function boardLine(fen: string, moves: readonly string[], previous?: BoardLine): BoardLine {
  const past = previous?.fen === fen ? previous.history : []
  let n = 0
  while (n < moves.length && n < past.length && past[n].lan === moves[n]) n++
  const history = past.slice(0, n)
  if (n < moves.length) {
    const board = new Chess(history.at(-1)?.after ?? fen)
    for (; n < moves.length; n++) history.push(board.move(moves[n]))
  }
  return { fen, history }
}
