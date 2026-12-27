import type { Chess, Color } from 'chess.js'
import { names, type Game } from './match'

export type MatchDisplay = { game: Pick<Game, 'result' | 'side' | 'mode'>; running: boolean }
type Context = {
  setup?: boolean
  frozen?: boolean
  drawing?: boolean
  earlier?: boolean
  replay?: 'before' | 'moving' | 'idle'
  match?: MatchDisplay
}

type Display = {
  state: 'turn' | 'check' | 'finished' | 'setup' | 'frozen'
  label: string
  side?: Color
  detail?: string
}

// The visible snapshot, not board orientation or the newest move in the game,
// determines who plays. Don't announce anything from a hidden prediction.
export function describeTurn(board: Chess, context: Context = {}): Display {
  const { setup, frozen, replay, earlier, match, drawing } = context
  if (setup) return { state: 'setup', label: 'Set up' }
  if (frozen) return { state: 'frozen', label: 'Frozen board' }
  if (board.isCheckmate()) return { state: 'finished', label: 'Checkmate' }
  if (board.isStalemate()) return { state: 'finished', label: 'Stalemate' }
  const result = !earlier && replay !== 'before' && match?.game.result
  if (result) {
    const label = result === '1/2-1/2' ? 'Draw' : result === '1-0' ? 'White wins' : 'Black wins'
    return { state: 'finished', label }
  }
  const side = board.turn()
  const check = board.isCheck()
  let detail
  if (drawing) detail = 'Drag an arrow'
  else if (replay === 'before') detail = 'Before'
  else if (replay === 'moving') detail = 'After'
  else if (match && earlier) detail = 'Replay'
  else if (match && !match.running) detail = 'Paused'
  else if (match) {
    detail = side === match.game.side ? 'You' : match.game.mode === 'cousin' ? 'Cousin' : 'Computer'
  }
  return {
    side,
    state: check ? 'check' : 'turn',
    label: names[side] + ' to move',
    detail: check ? 'In check' : detail,
  }
}
