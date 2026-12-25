import type { Chess } from 'chess.js'
import { Owl, Verdict, TutorAudio, type Mood } from './Feedback'
import { traceLine } from './trails'
import { pieceNames } from './academy'
import './practice-guide.css'

interface Props {
  title: string
  text: string
  mood?: Mood
}

export function PracticeGuide({ title, text, mood = 'ready' }: Props) {
  return (
    <div className={'practice-guide ' + mood}>
      {mood === 'ready' ? (
        <div className="guide-message" role="status">
          <Owl key={title} />
          <div>
            <strong>{title}</strong>
            <div>{text}</div>
          </div>
        </div>
      ) : (
        <Verdict withOwl right={mood === 'right'} title={title}>
          {text}
        </Verdict>
      )}
      <TutorAudio compact />
    </div>
  )
}

export function delayedReply(fn: () => void, ms: number) {
  const timer = setTimeout(fn, ms)
  return () => clearTimeout(timer)
}

// Only pass a move already entered, a shown reply or a requested hint.
// A wrong attempt uses endpoints only so we don't draw through a blocker.
export function practiceTrail(u?: string, mood: Mood = 'ready', id?: string | number) {
  if (!u) return
  const squares = mood === 'again' ? [u.slice(0, 2), u.slice(2, 4)] : traceLine(u)
  if (!squares.length || squares.some((s) => !/^[a-h][1-8]$/.test(s))) return
  return { squares, mood, id: mood + u + (id ?? '') }
}

// Describe one completed half-move without revealing checks or captures the
// learner has yet to find. No calls to the engine or lesson continuation.
export function lastFact(b: Chess) {
  const m = b.history({ verbose: true }).at(-1)
  if (!m) return ''
  const side = m.color === 'w' ? 'White' : 'Black'
  const where = m.isEnPassant() ? m.to[0] + m.from[1] : m.to
  const taken = m.captured
    ? ' took the ' + pieceNames[m.captured] + ' on ' + where
    : ' moved from ' + m.from + ' to ' + m.to
  const sentence =
    m.isKingsideCastle() || m.isQueensideCastle()
      ? side + ' castled. The king is now on ' + m.to + '.'
      : side + '’s ' + pieceNames[m.piece] + taken + '.'
  return (
    sentence +
    (m.promotion ? ' The pawn became a ' + pieceNames[m.promotion] + '.' : '') +
    (b.isCheck() && !b.isCheckmate() ? ' The king is in check.' : '')
  )
}
