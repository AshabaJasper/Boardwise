import { Chess } from 'chess.js'
import { apply, names } from './match'
import { pieceNames } from './academy'
import { story, describeMove, explainSolution } from './reviewStory'
import type { Finding } from './analysis'

export type Phase =
  'played' | 'reply' | 'consequence' | 'retry' | 'checking' | 'again' | 'uncertain' | 'solved'
export type Trial = { uci: string; reply?: string }
type Frame = {
  moves: string[]
  arrows: string[]
  heading: string
  message: string
  tile?: { fen: string; uci: string; label: string; kind: 'win' | 'past' | 'reply' | 'try' }
}

// The moves here have landed. Draw the *next* arrow from the resulting position,
// or trace a completed move when explaining a successful attempt.
export function reviewFrame(f: Finding, game: string[], phase: Phase, hint: number, trial?: Trial): Frame {
  const fen = f.fen
  const played = f.move!
  const reply = f.actual?.pv[1]
  const choice = f.candidate!.best
  const words = story(f)
  const base = { moves: [], arrows: [] }
  switch (phase) {
    case 'played':
      return {
        ...base,
        heading: words.title,
        message: words.played,
        arrows: [played],
        tile: { fen, uci: played, label: 'You played', kind: 'past' },
      }
    case 'reply':
    case 'consequence': {
      if (!reply) throw Error('Missing reply')
      const position = new Chess(fen)
      const before = apply(position, played).after
      const recorded = reply === game[f.i + 1]
      const landed = phase === 'consequence'
      if (landed) apply(position, reply)
      const moves = landed ? [played, reply] : [played]
      // The checking piece may not be the last piece to move (a discovered check).
      if (landed && position.isCheck()) {
        const [king] = position.findPiece({ type: 'k', color: f.side })
        const attackers = position.attackers(king, position.turn() === 'w' ? 'b' : 'w')
        const [from] = attackers
        const source =
          attackers.length > 1
            ? 'Two pieces attack'
            : 'The ' + pieceNames[position.get(from)!.type] + ' on ' + from + ' attacks'
        return {
          moves,
          arrows: attackers.map((s) => s + king),
          heading: position.isCheckmate() ? 'Checkmate' : 'Check',
          message:
            source +
            ' your king on ' +
            king +
            '. ' +
            (position.isCheckmate() ? 'No legal move stops the check.' : 'You must stop the check.'),
        }
      }
      return {
        moves,
        arrows: [reply],
        heading: landed ? 'What changed?' : recorded ? 'Their reply' : 'One possible reply',
        message: words.reply,
        tile: { fen: before, uci: reply, label: recorded ? 'They played' : 'They could play', kind: 'reply' },
      }
    }
    case 'retry':
      return {
        ...base,
        heading: 'Find a better move',
        message:
          hint === 2 ? words.idea : hint ? words.hint : 'Play a different move for ' + names[f.side] + '.',
        arrows: hint === 2 ? [choice] : [],
        tile: hint === 2 ? { fen, uci: choice, label: 'Try this', kind: 'try' } : undefined,
      }
    case 'checking':
      return {
        ...base,
        moves: [trial!.uci],
        heading: 'Checking your move…',
        message: 'Comparing your idea with the original position.',
      }
    case 'uncertain':
      return {
        ...base,
        moves: [trial!.uci],
        heading: 'Let’s compare',
        message: 'I couldn’t verify this one. Try again or ask for a hint.',
      }
    case 'again': {
      const { uci, reply: counter } = trial!
      const before = apply(new Chess(fen), uci).after
      return {
        heading: 'Look one move further',
        moves: [uci],
        arrows: counter ? [counter] : [],
        tile: counter ? { fen: before, uci: counter, label: 'Watch for', kind: 'reply' } : undefined,
        message: counter
          ? describeMove(before, counter)
          : 'The owl found a stronger move. Try a different plan.',
      }
    }
    case 'solved': {
      const { uci } = trial!
      return {
        heading: uci === choice ? 'You found it!' : 'That works too!',
        message: explainSolution(f, uci),
        moves: [uci],
        arrows: [uci],
        tile: { fen, uci, label: 'Your new move', kind: 'win' },
      }
    }
  }
}
