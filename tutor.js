import { Chess } from 'chess.js';

// These notes describe facts on the board. They do not pretend to know the
// engine's search or guarantee that a tactically interesting move is best.
const name = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const value = { k: 100, q: 9, r: 5, b: 3, n: 3, p: 1 };
const side = { w: 'White', b: 'Black' };
const opposite = colour => colour === 'w' ? 'b' : 'w';
const centre = ['d4', 'e4', 'd5', 'e5'];
const home = colour => colour === 'w' ? '1' : '8';
const rank = sq => Number(sq[1]);
const file = sq => sq.charCodeAt(0);
const king = (b, colour) => b.findPiece({ type: 'k', color: colour })[0];
const describe = (b, sq) => name[b.get(sq).type] + ' on ' + sq;
const listed = xs => xs.slice(0, 2).join(' and ');
const checkers = b => b.attackers(king(b, b.turn()), opposite(b.turn()));
const isSquare = sq => typeof sq === 'string' && /^[a-h][1-8]$/.test(sq);
const hasTarget = (b, src, dst, colour) => b.attackers(dst, colour).includes(src);

// Legal SAN is faster to enumerate than full Move objects. 'x' precedes
// the destination even in disambiguated captures and underpromotions.
function captures(b, moves) {
  return moves.filter(s => s.includes('x')).map(san => {
    const square = san.split('x')[1].slice(0, 2);
    const piece = b.get(square)?.type || 'p'; // en passant lands on an empty square
    const attacker = /^[KQRBN]/.test(san) ? san[0].toLowerCase() : 'p';
    const defended = b.isAttacked(square, opposite(b.turn()));
    const priority = (san.endsWith('#') ? 100 : 0) + value[piece] + (defended ? -Math.min(9, value[attacker]) : 1);
    return { square, piece, san, defended, priority };
  }).sort((a, b) => b.priority - a.priority);
}

function analyseScan(fen) {
  const b = new Chess(fen), us = b.turn(), them = opposite(us);
  const legal = b.moves(), checked = b.isCheck();
  if (!legal.length) return [
    checked ? 'Checkmate. The king is under attack with no legal escape.' : 'Stalemate. The king is safe but there is no legal move.',
    'No legal captures remain.',
    checked ? side[them] + ' wins. Rewind one move and look for the threat.' : 'The game is drawn. Look back for a way to leave the king a move.'
  ];
  if (b.isInsufficientMaterial()) return ['A check alone cannot win here.', 'Too little material remains for checkmate.', 'This position is a draw.'];
  const checks = legal.filter(s => /[+#]$/.test(s));
  const mate = checks.find(s => s.endsWith('#'));
  const checkText = mate ? mate + ' is checkmate. Trace every escape square.'
    : checks.length ? listed(checks) + (checks.length === 1 ? ' is the only check. Find the reply.' : ' give check. Compare the replies.')
    : checked ? 'No countercheck. Deal with the attack on your king.'
    : 'No check yet. Look for a line toward the king on ' + king(b, them) + '.';
  const takes = captures(b, legal), top = takes[0];
  const captureText = !top ? 'No legal capture. Look for a piece you can improve.'
    : top.san.endsWith('#') ? top.san + ' captures the ' + name[top.piece] + ' with mate.'
    : !b.get(top.square) ? top.san + ' takes a pawn en passant. Check the newly opened file.'
    : top.san + ' takes a ' + name[top.piece] + '. ' + (takes.length > 1 ? 'Compare it with ' + takes[1].san + '.' : 'Can they recapture?');
  let threat;
  if (checked) {
    const attackers = checkers(b);
    threat = attackers.length > 1 ? 'Double check. Move the king, for example ' + legal[0] + '.'
      : 'The ' + describe(b, attackers[0]) + ' gives check. ' + (legal.length === 1 ? legal[0] + ' is forced.' : 'One legal answer is ' + legal[0] + '.');
  } else {
    // A null move is only a thought experiment. It reveals the opponent’s
    // immediate ideas if we were to ignore them, without changing the game.
    b.setTurn(them);
    const replies = b.moves(), danger = replies.find(s => s.endsWith('#'));
    const take = captures(b, replies)[0];
    const check = replies.find(s => s.endsWith('+'));
    if (danger) threat = 'If you ignore it, ' + side[them] + ' threatens mate with ' + danger + '.';
    else if (take) threat = 'Watch for ' + take.san + '. Your ' + describe(b, take.square) + (take.defended ? ' is attacked. Check the trade.' : ' is undefended.');
    else if (check) threat = 'Imagine ' + side[them] + ' playing ' + check + '. How would your king respond?';
    else if (b.moveNumber() <= 8) threat = 'No immediate enemy check or capture. Can you control d4 or e4 and develop a piece?';
    else threat = 'No immediate enemy check or capture. Can you attack two targets at once?';
  }
  return [checkText, captureText, threat];
}

let lastFen, lastScan;
export function scan(fen) {
  if (lastScan && fen === lastFen) return lastScan.slice();
  try {
    lastScan = analyseScan(fen);
    lastFen = fen;
    return lastScan.slice();
  } catch {
    return ['Check the position first.', 'Load a valid board to see captures.', 'Each side needs one king.'];
  }
}

// Return intervening squares only for a straight or diagonal line.
function between(a, z) {
  const dx = file(z) - file(a), dy = rank(z) - rank(a);
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return [];
  const result = [];
  for (let i = 1; i < Math.max(Math.abs(dx), Math.abs(dy)); i++)
    result.push(String.fromCharCode(file(a) + i * Math.sign(dx)) + (rank(a) + i * Math.sign(dy)));
  return result;
}

function pinTarget(b, from, k) {
  const type = b.get(from).type, straight = file(from) === file(k) || rank(from) === rank(k);
  if (!(straight ? 'rq' : 'bq').includes(type)) return;
  const blocks = between(from, k).filter(s => b.get(s));
  if (blocks.length === 1 && b.get(blocks[0]).color === b.get(k).color) return blocks[0];
}

function teachingNote(fen, uci) {
  const before = new Chess(fen), b = new Chess(fen);
  const m = b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  const us = m.color, them = b.turn(), type = m.promotion || m.piece;
  const to = m.to, from = m.from, k = king(b, them), replies = b.moves();
  const castled = m.isKingsideCastle() || m.isQueensideCastle();
  const inCheck = before.isCheck(), checks = b.isCheck() ? checkers(b) : [];
  let main, tip;
  if (castled) {
    const rookTo = (m.isKingsideCastle() ? 'f' : 'd') + home(us);
    main = 'Castling moves the king to ' + to + ' and the rook to ' + rookTo + ' in one turn.';
  } else if (m.promotion) {
    main = 'The pawn ' + (m.captured ? 'takes the ' + name[m.captured] + ' and ' : '') + 'promotes to a ' + name[type] + ' on ' + to + '.';
  } else if (m.isEnPassant()) {
    main = 'En passant takes the pawn on ' + to[0] + from[1] + ' by landing on ' + to + '.';
  } else if (m.captured) {
    main = 'The ' + name[type] + ' takes the ' + name[m.captured] + ' on ' + to + '.';
  } else if (inCheck) {
    main = type === 'k' ? 'The king steps out of check to ' + to + '.' : 'The ' + name[type] + ' blocks the check on ' + to + '.';
  }
  if (!replies.length && !checks.length) return 'Stalemate. ' + (main ? main + ' ' : '') + side[them] + ' has no legal move but the king is safe. The game is drawn.';
  if (b.isInsufficientMaterial()) return (main || 'The ' + name[type] + ' moves to ' + to + '.') + ' Neither side has enough material to checkmate.';
  if (checks.length) {
    const discovered = checks.find(s => s !== to && before.get(s)?.color === us);
    const kind = !replies.length ? 'Checkmate' : checks.length > 1 ? 'Double check' : discovered ? 'Discovered check' : 'Check';
    // Captures, en passant and promotions can also uncover a checking line.
    // Keep the move itself in the explanation even when another piece checks.
    const action = main && (checks.length > 1 || discovered) ? main + ' ' : '';
    const cause = action + (checks.length > 1 ? 'The ' + listed(checks.map(s => describe(b, s))) + ' both attack the king.'
      : discovered ? 'Moving the ' + name[m.piece] + ' opens the line from the ' + describe(b, discovered) + ' to the king on ' + k + '.'
      : main || 'The ' + describe(b, checks[0]) + ' attacks the king on ' + k + '.');
    if (!replies.length) return kind + '! ' + cause + ' There is no legal escape.';
    if (checks.length > 1) return kind + '! ' + cause + ' Only a king move can answer both.';
    const targets = b.board().flat().filter(p => p && p.color === them && 'qrbn'.includes(p.type) && hasTarget(b, to, p.square, us)).sort((p,q) => value[q.type] - value[p.type]);
    if (targets.length && checks.includes(to)) tip = 'The ' + name[type] + ' also attacks the ' + describe(b, targets[0].square) + ', a fork.';
    else if (replies.length === 1) tip = side[them] + ' must play ' + replies[0] + '.';
    else tip = 'Find a legal reply before planning the next move.';
    return kind + '! ' + cause + ' ' + tip;
  }
  const pieces = b.board().flat().filter(Boolean).sort((a, z) => value[z.type] - value[a.type]);
  const enemies = pieces.filter(p => p.color === them && p.type !== 'k');
  const attacked = enemies.filter(p => hasTarget(b, to, p.square, us));
  const big = attacked.filter(p => p.type !== 'p');
  const pin = pinTarget(b, to, k);
  const mated = replies.find(s => s.endsWith('#'));
  const recapture = replies.find(s => s.includes('x' + to) || (m.isBigPawn() && s.includes('x' + from[0] + (us === 'w' ? '3' : '6'))));
  const central = centre.filter(s => hasTarget(b, to, s, us));
  const starting = 'nb'.includes(type) && from[1] === home(us) && to[1] !== home(us) && before.moveNumber() <= 12;
  if (!main && starting) main = 'The ' + name[type] + ' develops from ' + from + ' to ' + to + '.';
  if (!main && type === 'p' && centre.includes(to)) main = 'The pawn takes space in the centre on ' + to + '.';
  if (big.length > 1) tip = 'The ' + name[type] + ' forks the ' + listed(big.map(p => describe(b, p.square))) + '.';
  else if (pin) tip = 'The ' + describe(b, pin) + ' is pinned because moving off that line would expose the king.';
  else if (big.length) tip = 'The ' + describe(b, to) + ' now attacks the ' + describe(b, big[0].square) + '.';
  else {
    // Look for a previously blocked long-range piece supporting a tactic.
    for (const target of enemies) {
      if (target.type === 'p') continue;
      const src = b.attackers(target.square, us).find(s => s !== to && 'brq'.includes(b.get(s).type) &&
        before.get(s)?.color === us && !hasTarget(before, s, target.square, us));
      if (src) { tip = 'The move uncovers a ' + describe(b, src) + ' attacking the ' + describe(b, target.square) + '.'; break; }
    }
  }
  if (!tip) {
    const protectedPiece = pieces.find(p => p.color === us && p.type !== 'k' && b.isAttacked(p.square, them)
      && hasTarget(b, to, p.square, us) && !hasTarget(before, from, p.square, us));
    if (protectedPiece) tip = 'The ' + name[type] + ' adds support to the attacked ' + describe(b, protectedPiece.square) + '.';
    else if (attacked.length) tip = 'The ' + describe(b, to) + ' puts pressure on the pawn on ' + attacked[0].square + '.';
    else if (type === 'p' && to[1] === (us === 'w' ? '7' : '2')) {
      const target = to[0] + home(them);
      tip = b.get(target)
        ? 'The pawn on ' + to + ' is one row from promotion. The ' + describe(b, target) + ' blocks it.'
        : 'The pawn on ' + to + ' is one step from promotion on ' + target + '.';
    }
    else if (central.length && !(type === 'p' && centre.includes(to))) tip = 'From ' + to + ' the ' + name[type] + ' controls ' + listed(central) + ' in the centre.';
    else if (castled) tip = 'Check how well the pawns in front of the king are protected.';
    else if (type === 'p' && before.moveNumber() <= 12 && 'de'.includes(from[0]) && from[1] === (us === 'w' ? '2' : '7')) {
      const bishop = (from[0] === 'd' ? 'c' : 'f') + home(us);
      if (b.get(bishop)?.type === 'b' && b.get(bishop)?.color === us) tip = 'The move opens a diagonal for the bishop on ' + bishop + '.';
    }
  }
  if (!tip && type === 'p' && central.length) tip = 'The pawn controls ' + listed(central) + '.';
  if (!main && !tip) main = 'The ' + name[type] + ' moves from ' + from + ' to ' + to + '.';
  const warning = mated ? 'Watch out for ' + mated + ', which would end the game.'
    : recapture ? side[them] + ' can answer with ' + recapture + '.'
    : m.captured ? 'There is no immediate recapture on ' + to + '.'
    : !tip ? 'What can ' + side[them] + ' attack in reply?' : '';
  return [main, tip, warning].filter(Boolean).join(' ');
}

export function explain(fen, uci) {
  if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) return 'Choose an origin and a destination square.';
  try { return teachingNote(fen, uci.toLowerCase()); }
  catch { return illegal(fen, uci.slice(0, 2), uci.slice(2, 4)); }
}

function castleProblem(b, from, to) {
  const us = b.turn(), row = home(us), short = to[0] === 'g';
  if (from !== 'e' + row || to[1] !== row || !'gc'.includes(to[0]))
    return 'Castling starts with the king on e' + row + ' and ends on g' + row + ' or c' + row + '.';
  if (!b.getCastlingRights(us)[short ? 'k' : 'q']) return 'Castling rights are gone on that side. The king and rook must both be unmoved.';
  if (b.isCheck()) return 'You cannot castle out of check. Get the king safe first.';
  const rook = (short ? 'h' : 'a') + row;
  const block = between(from, rook).find(s => b.get(s));
  if (block) return 'The ' + describe(b, block) + ' blocks castling. Clear the squares between king and rook.';
  const danger = [(short ? 'f' : 'd') + row, to].find(s => b.isAttacked(s, opposite(us)));
  if (danger) return 'The ' + describe(b, b.attackers(danger, opposite(us))[0]) + ' attacks ' + danger + '. A king cannot castle through or into check.';
  return 'Castling requires the original rook on ' + rook + ' and a safe path for the king.';
}

export function illegal(fen, from, to) {
  if (!isSquare(from) || !isSquare(to)) return 'Choose two squares on the board.';
  let b;
  try { b = new Chess(fen); } catch { return 'Load a position with both kings before trying a move.'; }
  const pc = b.get(from), dst = b.get(to), us = b.turn();
  if (!pc) return from + ' is empty. Start on one of your pieces.';
  if (pc.color !== us) return 'It is ' + side[us] + '’s turn. Choose a ' + side[us].toLowerCase() + ' piece.';
  if (from === to) return 'Pick a different square for the ' + name[pc.type] + '.';
  const legal = b.moves({ square: from, verbose: true }).find(m => m.to === to);
  if (legal) return legal.promotion ? 'Choose a queen, rook, bishop or knight to complete the promotion.' : legal.san + ' is legal. Check the goal for this exercise.';
  const dx = Math.abs(file(to) - file(from)), dy = Math.abs(rank(to) - rank(from)), type = pc.type;
  if (type === 'k' && !dy && dx === 2) return castleProblem(b, from, to);
  if (dst?.color === us) return 'Your own ' + describe(b, to) + ' occupies that square. You cannot capture it.';
  if (dst?.type === 'k') return 'Checkmate ends the game before the king is captured.';
  if (type === 'n' && dx * dy !== 2) return 'A knight jumps two squares in one direction and one sideways, like an L.';
  if (type === 'b' && dx !== dy) return 'A bishop moves diagonally and stays on the same colour square.';
  if (type === 'r' && dx && dy) return 'A rook moves straight along a row or column. Pick a square in line with ' + from + '.';
  if (type === 'q' && dx && dy && dx !== dy) return 'A queen can move straight or diagonally, but cannot bend its path.';
  if (type === 'k' && Math.max(dx, dy) > 1) return 'A king moves one square at a time unless castling.';
  if (type === 'p') {
    const forward = (rank(to) - rank(from)) * (us === 'w' ? 1 : -1);
    if (forward <= 0) return 'Pawns move forward toward rank ' + (us === 'w' ? '8' : '1') + '. They cannot move sideways or backwards.';
    if (dx > 1 || (dx && dy !== 1)) return 'Pawns capture only one square diagonally forward.';
    if (dx && !dst && b.fen({ forceEnpassantSquare: true }).split(' ')[3] !== to) return 'There is no piece to take on ' + to + '. En passant is only possible immediately after an adjacent pawn advances two squares past your pawn.';
    if (!dx && dst) return 'The ' + describe(b, to) + ' blocks your pawn. Pawns capture diagonally.';
    if (dy > 2 || (dy === 2 && from[1] !== (us === 'w' ? '2' : '7'))) return 'A pawn may advance two squares only on its first move. Otherwise it advances one.';
  }
  if (type !== 'n') {
    const block = between(from, to).find(s => b.get(s));
    if (block) return 'The ' + describe(b, block) + ' blocks the path. Only a knight can jump over pieces.';
  }
  // The movement pattern works. Rebuild the attempted position to identify
  // the specific attacker that makes it illegal, including uncovered lines.
  const checked = b.isCheck();
  b.remove(from);
  if (type === 'p' && dx && !dst) b.remove(to[0] + from[1]);
  b.put(pc, to);
  const danger = checkers(b)[0];
  if (danger && type === 'k') return 'The ' + describe(b, danger) + ' covers ' + to + '. A king cannot move into check.';
  if (danger && checked) return 'Your king would still be in check from the ' + describe(b, danger) + '. Answer the check first.';
  if (danger) return 'Moving the ' + name[type] + ' exposes your king to the ' + describe(b, danger) + '. Keep that line blocked.';
  return 'Select the ' + name[type] + ' again to see where it can move.';
}
