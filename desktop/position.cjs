'use strict'
const { Chess } = require('chess.js')
const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/

function requireThat(condition, message) {
  if (!condition) throw new Error(message)
}

// Reject ambiguous input before the engine sees it. Never pipe arbitrary text to UCI.
function position(fen) {
  requireThat(
    typeof fen === 'string' &&
      fen.length < 120 &&
      /^[pnbrqkPNBRQK1-8/]+ [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d{1,6} \d{1,6}$/.test(fen),
    'Expected a complete FEN.',
  )
  const game = new Chess(fen)
  const board = game.board().flat().filter(Boolean)
  const last = game.turn() === 'w' ? 'b' : 'w'
  const king = board.find((p) => p.type === 'k' && p.color === last)
  requireThat(
    king && !game.isAttacked(king.square, game.turn()),
    'The previous mover left their king in check.',
  )
  for (const color of ['w', 'b']) {
    const army = board.filter((p) => p.color === color)
    requireThat(army.length <= 16 && army.filter((p) => p.type === 'p').length <= 8, 'Too many pieces.')
    const home = color === 'w' ? '1' : '8'
    const on = (type, file) => army.some((p) => p.type === type && p.square === file + home)
    const rights = game.getCastlingRights(color)
    if (rights.k || rights.q)
      requireThat(
        on('k', 'e') && (!rights.k || on('r', 'h')) && (!rights.q || on('r', 'a')),
        'Castling rights do not match the king and rook.',
      )
  }
  const ep = fen.split(' ')[3]
  if (ep !== '-') {
    const pawn = game.get(ep[0] + (last === 'w' ? '4' : '5'))
    requireThat(!game.get(ep) && pawn?.type === 'p' && pawn.color === last, 'Invalid en passant square.')
  }
  return game
}

function apply(game, move) {
  requireThat(typeof move === 'string' && uci.test(move), 'Expected a coordinate move such as d4d7.')
  const result = game.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
  requireThat(result.lan === move, 'Invalid move or promotion.')
  return result
}

function replay(fen, moves = [], max = 2048) {
  requireThat(Array.isArray(moves) && moves.length <= max, 'Invalid or oversized variation.')
  const game = position(fen)
  for (const move of moves) apply(game, move)
  return game
}

module.exports = { requireThat, uci, position, apply, replay }
