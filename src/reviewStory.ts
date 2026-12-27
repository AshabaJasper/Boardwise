import { Chess, type Move } from 'chess.js'
import { pieceNames as piece } from './academy'
import type { Finding } from './analysis'
import { reactToMove } from './gameReactions'
import { apply } from './match'
import { traceLine } from './trails'

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
const mates = (m: Move) => m.san.endsWith('#')
const checks = (m: Move) => mates(m) || m.san.endsWith('+')
const victim = (m: Move) => (m.isEnPassant() ? m.to[0] + m.from[1] : m.to)
const kingAfter = (m: Move) =>
  new Chess(m.after).findPiece({ type: 'k', color: m.color === 'w' ? 'b' : 'w' })[0]

// A saved report can be incomplete. Only narrate moves verified at this exact position.
function read(fen: string, uci?: string) {
  if (!uci) return
  try {
    return apply(new Chess(fen), uci)
  } catch {
    return
  }
}
export function moveLabel(fen: string, uci: string) {
  const m = read(fen, uci)
  if (!m) return 'Move unavailable'
  const promotion = m.promotion ? ' → ' + piece[m.promotion] : ''
  return capital(piece[m.piece]) + ' ' + m.from + ' → ' + m.to + promotion
}

function describe(m: Move) {
  const end = mates(m)
    ? ' Checkmate.'
    : checks(m)
      ? ' Check.'
      : new Chess(m.after).isStalemate()
        ? ' Stalemate.'
        : ''
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const rank = m.from[1]
    const rook = m.isKingsideCastle() ? 'h' + rank + ' to f' + rank : 'a' + rank + ' to d' + rank
    return `Castling moves the king from ${m.from} to ${m.to} and the rook from ${rook}.${end}`
  }
  if (m.isEnPassant())
    return `The pawn goes from ${m.from} to ${m.to} and takes the pawn on ${victim(m)} en passant.${end}`
  const action = m.captured ? ' takes the ' + piece[m.captured] + ' on ' : ' moves to '
  const promotion = m.promotion ? ' and becomes a ' + piece[m.promotion] : ''
  return 'The ' + piece[m.piece] + ' from ' + m.from + action + m.to + promotion + '.' + end
}

export function describeMove(fen: string, uci: string) {
  const m = read(fen, uci)
  return m ? describe(m) : 'Move unavailable.'
}

function recapture(m: Move) {
  return new Chess(m.after).moves({ verbose: true }).find((r) => r.captured && victim(r) === m.to)
}

// Compare the same reply on both boards. A defender might be pinned, or
// a check might come from a piece other than the one that moved.
function counter(better: Move, reply: Move) {
  const unit = piece[better.promotion || better.piece]
  const again = read(better.after, reply.lan)
  if (!again) {
    if (better.captured && victim(better) === reply.from)
      return `Your ${piece[better.piece]} takes the ${piece[reply.piece]} on ${reply.from} before it can move.`
    if (checks(better)) return `You give check. The move from ${reply.from} to ${reply.to} can’t answer it.`
    if (reply.isEnPassant())
      return `After you move to ${better.to}, there’s no en passant capture on ${reply.to}.`
    if (traceLine(reply.lan).slice(1, -1).includes(better.to))
      return `Your ${unit} on ${better.to} blocks the path from ${reply.from} to ${reply.to}.`
    return `After you move to ${better.to}, the reply from ${reply.from} to ${reply.to} is no longer legal.`
  }
  if (checks(reply) && !checks(again)) {
    const king = kingAfter(reply)
    if (
      new Chess(reply.after).attackers(king, reply.color).includes(reply.to) &&
      traceLine(reply.to + king)
        .slice(1, -1)
        .includes(better.to) &&
      king === kingAfter(again)
    )
      return `Your ${unit} on ${better.to} blocks the check from ${reply.to} to your king on ${king}.`
    return `After you move to ${better.to}, the same reply to ${reply.to} no longer gives check.`
  }
  if (mates(reply) && !mates(again)) {
    const defences = new Chess(again.after).moves({ verbose: true })
    if (defences.some((m) => m.from === better.to && m.captured && victim(m) === again.to))
      return `From ${better.to}, your ${unit} can take the ${piece[again.promotion || again.piece]} on ${again.to} after that check.`
    const escape = defences.find((m) => m.piece === 'k' && m.to === better.from)
    if (escape)
      return `Moving to ${better.to} frees ${escape.to}. After that check your king can go from ${escape.from} to ${escape.to}.`
    const block = defences.find((m) => m.from === better.to && m.piece !== 'k' && !m.captured)
    if (block) return `From ${better.to}, your ${unit} can block that check on ${block.to}.`
    const defence = defences[0]
    if (defence)
      return `After that check, your ${piece[defence.piece]} can now move from ${defence.from} to ${defence.to}.`
  }
  if (reply.captured && !again.captured)
    return `The same reply to ${reply.to} no longer takes your ${piece[reply.captured]}.`
  if (reply.captured && again.captured && !recapture(reply)) {
    const back = recapture(again)
    if (back)
      return `If they take on ${victim(again)}, your ${piece[back.piece]} on ${back.from} can now take back.`
  }
}

type Lesson = { title: string; hint: string; takeaway: string }
function focus(better: Move, reply?: Move): Lesson {
  if (mates(better))
    return {
      title: 'Mate in one',
      hint: 'Which check leaves their king no escape?',
      takeaway: 'Check for a quick mate before you start trading pieces.',
    }
  if (reply && mates(reply))
    return {
      title: 'A mating threat',
      hint: 'How can you stop that check or give your king a way out?',
      takeaway: 'Before you move, look for checks against your own king.',
    }
  if (better.promotion)
    return {
      title: 'Time to promote',
      hint: 'Can a pawn reach the last row?',
      takeaway: 'When a pawn reaches the last row, check each promotion choice.',
    }
  if (reply?.captured && !recapture(reply))
    return {
      title: capital(piece[reply.captured]) + ' at risk',
      hint: `Can you save your ${piece[reply.captured]} or find a stronger threat?`,
      takeaway: 'Before a trade, see which pieces can actually take back.',
    }
  if (checks(better))
    return {
      title: 'A forcing check',
      hint: 'Look for a check. How could they answer it?',
      takeaway: 'A check makes your opponent deal with the attack first.',
    }
  if (reply && checks(reply))
    return {
      title: 'A dangerous check',
      hint: 'Look at your king. Can you change how that check works?',
      takeaway: 'Look for checks your opponent could play after your move.',
    }
  if (better.captured)
    return {
      title: 'A chance to capture',
      hint: 'What could you take? Look for their reply before you commit.',
      takeaway: 'When you spot a capture, picture the next move too.',
    }
  return {
    title: 'A move to compare',
    hint: 'Try a different move with your ' + piece[better.piece] + '.',
    takeaway: 'Compare two moves and picture the reply to each.',
  }
}

function impact(played: Move, reply?: Move) {
  if (reply && checks(reply)) {
    const king = kingAfter(reply)
    if (
      new Chess(reply.after).attackers(king, reply.color).includes(reply.to) &&
      traceLine(reply.to + king).length > 2
    )
      return `After your move to ${played.to}, the path from ${reply.to} to your king on ${king} is open.`
    return `After you move to ${played.to}, they can check your king on ${king}.`
  }
  if (reply?.captured) {
    const target = piece[reply.captured] + ' on ' + victim(reply)
    return (
      'They can take your ' +
      target +
      '. ' +
      (recapture(reply) ? 'You can take back.' : 'You can’t take back right away.')
    )
  }
  if (played.piece === 'p' && (played.from === 'f2' || played.from === 'f7')) {
    const fact = reactToMove(played)
    if (fact.label === 'Open diagonal') {
      const lane = fact.arrows[0]
      return `Moving the pawn from ${played.from} opens the diagonal from ${lane.slice(0, 2)} to your king on ${lane.slice(2)}.`
    }
  }
  return describe(played)
}

function idea(better: Move, reply?: Move) {
  if (reply && !mates(better)) {
    const defence = counter(better, reply)
    if (defence) return defence
  }
  if (checks(better) || better.captured || better.promotion) return describe(better)
  const reaction = reactToMove(better)
  if (
    reaction.text.length <= 80 &&
    ['centre', 'attack', 'fork', 'develop', 'castle', 'draw'].includes(reaction.kind)
  )
    return reaction.text
  return describe(better)
}

function replayThreat(f: Finding) {
  const played = read(f.fen, f.move)
  const response = f.actual?.best === f.move && f.actual?.pv[0] === f.move ? f.actual?.pv[1] : undefined
  return { played, reply: played && read(played.after, response) }
}

// An accepted alternative can answer the same threat in a different way.
// Use the learner's move, never the candidate's destination or its continuation.
export function explainSolution(f: Finding, uci: string): string {
  const chosen = read(f.fen, uci)
  if (!chosen) return 'Move unavailable.'
  return idea(chosen, uci === f.move ? undefined : replayThreat(f).reply)
}

export function story(f: Finding) {
  const { played, reply } = replayThreat(f)
  const better = read(f.fen, f.candidate?.best)
  const different = better && played && better.lan !== played.lan
  const lesson = different
    ? focus(better, reply)
    : {
        title: 'Read the position',
        hint: 'Look for checks and captures for both sides.',
        takeaway: 'Think about their next move before you choose yours.',
      }
  return {
    ...lesson,
    played: played ? impact(played, reply) : 'Start from this position.',
    reply: reply ? describe(reply) : 'No reply was checked here.',
    idea: better ? idea(better, different ? reply : undefined) : 'Try another move and look for the reply.',
  }
}
