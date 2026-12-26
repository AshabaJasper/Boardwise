import { Chess } from 'chess.js'
import { puzzles, importedIds } from '../src/academy'

// Enumerate every available immediate checkmate at each learner turn, even
// before the final ply and in puzzles whose theme is not checkmate.
export function alternateMates() {
  const alternatives: { id: string; moves: string[] }[] = []
  for (const { id, fen, moves } of puzzles) {
    if (importedIds.has(id)) continue
    const board = new Chess(fen)
    for (const [i, move] of moves.entries()) {
      if (i % 2 === 0) {
        for (const san of board.moves()) {
          if (!san.endsWith('#')) continue
          const { lan } = board.move(san)
          board.undo()
          if (lan !== move) alternatives.push({ id, moves: [...moves.slice(0, i), lan] })
        }
      }
      board.move(move)
    }
  }
  return alternatives
}
