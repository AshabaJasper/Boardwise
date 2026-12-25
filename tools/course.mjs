// Original Boardwise lessons. Compile into the same format as the base course.
import { Chess } from 'chess.js'
import fs from 'node:fs'
import { explain } from '../tutor.js'
const read = (s) => JSON.parse(fs.readFileSync(new URL('../content/' + s + '.json', import.meta.url), 'utf8'))
const base = read('lessons')
const extra = [...base.map((x) => ({ name: x.name, lessons: [] })), { name: 'Competitive play', lessons: [] }]
const after = (sans, fen) => {
  const b = new Chess(fen)
  for (const san of sans.split(' ')) b.move(san)
  return b.fen()
}
function drill(ch, id, title, fen, training, intro, takeaway, notes, quiz, any) {
  try {
    const b = new Chess(fen)
    const steps = training.split(' ').map((m, i) => {
      const auto = i % 2 === 1
      if (b.isGameOver()) throw new Error('Position already over before ' + m)
      const note = notes[Math.floor(i / 2)]
      const from = b.fen(),
        move = b.move(m)
      if (m.includes('#') && !b.isCheckmate()) throw Error('False mate ' + title)
      const why = auto ? note[3] || explain(from, move.lan) : note[2]
      if (!why) throw Error('Missing feedback ' + m)
      return {
        move: move.lan,
        prompt: auto ? 'Predict the reply.' : note[0],
        hint: auto ? '' : note[1],
        why,
        auto,
      }
    })
    if (notes.length !== Math.ceil(steps.length / 2)) throw Error('Mismatched prompts')
    if (any) steps.at(-1).any = any
    extra[ch - 1].lessons.push({
      id: 'bw-' + id,
      title,
      fen,
      intro,
      takeaway,
      steps,
      quiz,
      test: id.endsWith('-test'),
    })
  } catch (e) {
    console.error(title, e.message)
    process.exitCode = 1
  }
}

drill(
  1,
  'board-test',
  'Clear a path',
  '7k/5p2/8/1b6/8/8/2R2n2/6K1 w - - 0 1',
  'Rxf2',
  'Find your white rook, the tower on c2. Look along its row and its column. Which black piece is in reach?',
  'Rows run across the board and have numbers. Columns run up and down and have letters. Chess players call a row a rank and a column a file.',
  [
    [
      'Take one black piece with your rook.',
      'Follow each straight path until you reach the first piece. The rook cannot jump or turn.',
      'The rook moved across row 2 from c2 to f2. Nothing stood between it and the black knight.',
    ],
  ],
  ['Why couldn’t the rook take the pawn on f7 from c2?', 'It was in a different row and column.', 'Rooks can never take pawns.'],
)
drill(
  2,
  'two-checks',
  'A double check',
  '4r1k1/8/8/8/1b6/8/8/4K3 w - - 0 1',
  'Kf1',
  'Two attackers point at the king. A block on one line would leave the other one open.',
  'Against a double check, focus on king moves. Test the destination for attacks before you touch the king.',
  [
    [
      'Step to safety on the first rank.',
      'Trace the e-file and the dark diagonal to the king.',
      'The king steps off both lines. An attack on the old square does not extend sideways to f1.',
    ],
  ],
  undefined,
  ['e1d1', 'e1f2'],
)
drill(
  2,
  'safety-test',
  'Escape with tempo',
  '6k1/8/8/8/7r/8/4B3/7K w - - 0 1',
  'Kg2',
  'Find a safe route out of check. Try moving the king towards the centre.',
  'A check needs an immediate legal answer. You can move the king, take the attacker or interpose a piece if the line permits.',
  [
    [
      'Move the king to safety on the second rank.',
      'The rook covers every open square on its file.',
      'Your king now has room on both sides. The enemy rook covers the h-file, not g2.',
    ],
  ],
)

drill(
  3,
  'transit',
  'An attacked crossing',
  '1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1',
  'O-O-O',
  'White still has both castling rights. One crossing square is attacked. Castling through it would be illegal.',
  'The king’s start, crossing square and landing square must all be safe. Returning a king or rook to its original square cannot restore lost rights.',
  [
    [
      'Castle on the safe side.',
      'Look down the enemy rook’s file before choosing a side.',
      'The rook on f8 attacks f1. The path e1, d1, c1 avoids that attack.',
    ],
  ],
)
drill(
  3,
  'window',
  'The capture window closes',
  '7k/8/8/2pP4/8/8/5P2/6K1 w - c6 0 2',
  'f3 Kh7 d6',
  'Black just played c7 to c5. You could take that pawn now, but choose a different move to see when the right expires.',
  'En passant is a one-turn option. After any other move, the empty square is no longer a capture target.',
  [
    [
      'Move the f-pawn one step instead.',
      'Choose the pawn near your king.',
      'The chance to capture en passant has expired.',
      'Black moves the king. The old double step no longer counts as Black’s last move.',
    ],
    [
      'Can your advanced pawn still take on c6? Try, then push straight ahead.',
      'Look for an empty square in front of the pawn.',
      'There is no pawn on c6. The d-pawn can only go forward here.',
    ],
  ],
)
drill(
  3,
  'promote-test',
  'A choice on the last rank',
  '8/1P5k/8/8/8/8/1K6/2r5 w - - 0 1',
  'b8=R',
  'Choose any promotion and compare what the new piece attacks. Play the position again with a different choice.',
  'You can promote to a queen, rook, bishop or knight, even when you already have one of that piece.',
  [
    [
      'Promote your pawn. Any of the four pieces counts.',
      'Move the pawn to the back rank.',
      'The new rook can immediately use its whole row and file. In a game, compare all four choices before committing.',
    ],
  ],
  [
    'Could you promote to a second queen?',
    'Yes. Your current pieces do not limit promotion.',
    'No. You need to lose the first queen.',
  ],
  ['b7b8q', 'b7b8n', 'b7b8b'],
)

drill(
  4,
  'disambiguation',
  'Which knight?',
  '6k1/8/8/8/8/8/8/1N2KN2 w - - 0 1',
  'Nbd2',
  'Two knights can reach d2. In the move Nbd2, N means knight and b identifies the starting file.',
  'If a file cannot distinguish two legal moves, use the rank. In rare positions both the file and rank are needed.',
  [['Play Nbd2.', 'Start on the b-file.', 'The b-knight went to d2. The knight on f1 stayed home.']],
)
drill(
  4,
  'draw-clock',
  'Fifty moves each',
  '7k/8/8/8/8/3K4/R7/8 w - - 99 60',
  'Ra8+',
  'The position record says 99 turns by individual players have passed without a capture or pawn move. Make one more.',
  'A correct claim can draw after 50 moves each or three occurrences. The draw is automatic after 75 moves each or five occurrences. Mate on the last move takes priority.',
  [
    [
      'Give check from the eighth rank without a capture.',
      'The rook has an open file.',
      'The count reached 100 half-moves. Black can now claim a draw. A check on its own does not reset this count.',
    ],
  ],
  ['What resets this counter?', 'Any capture or pawn move.', 'Any check or king move.'],
)
drill(
  4,
  'dead-test',
  'A dead position',
  '7k/8/8/4b3/3K4/8/8/1B6 w - - 0 1',
  'Kxe5',
  'Black has only one piece beside the king. Take it to illustrate why a game can be drawn immediately.',
  'A dead position allows no mate by any legal sequence, even with cooperation. Programs can detect common cases and miss unusual blocked positions. Ask the arbiter if you are unsure.',
  [
    [
      'Capture the checking piece.',
      'Check whether the bishop is protected.',
      'One king has a bishop, the other is alone. Neither side can deliver mate.',
    ],
  ],
)

const legal = base[4].lessons[5].fen
drill(
  5,
  'decline-legal',
  'Decline Légal’s Trap',
  after('Nxe5', legal),
  'dxe5',
  'Play Black. The tempting bishop capture on d1 allows a bishop check and a knight mate. Compare that with removing the central knight.',
  'You may still have a difficult game after allowing the fork. Prevent it earlier by developing and defending e5 instead of overestimating a pin.',
  [
    [
      'Remove the knight with a pawn.',
      'Look for a pawn guarding e5.',
      'The knight that was about to support the mating attack is gone.',
    ],
  ],
)

drill(
  5,
  'fool-white',
  'Fool’s Mate · trace the mistake',
  new Chess().fen(),
  'f3 e5 g4 Qh4#',
  'Play White to reconstruct two mistakes deliberately. Then go back to Survive the same attack to repair the second one.',
  'The f-pawn left f2. The g-pawn’s second step forfeited the chance to block on g3. A central pawn move would have been safer.',
  [
    [
      'Recreate the first mistake by moving your f-pawn one square.',
      'Look at the pawn beside the one in front of your king.',
      'This exposes the e1–h4 diagonal.',
      'Black opens the queen’s path from d8 to h4.',
    ],
    [
      'Reconstruct the final mistake. Push the g-pawn two squares.',
      'Why would moving just one square make a difference?',
      'The g-pawn can no longer block on g3. Predict the queen check.',
      'The queen reaches h4. White cannot block, take the queen or move the king.',
    ],
  ],
  ['Which pawn originally blocked this check?', 'The f-pawn.', 'The h-pawn.'],
)
drill(
  5,
  'scholar-black',
  'Scholar’s Mate · defend too late',
  after('e4'),
  'e5 Qh5 Nc6 Bc4 Nf6 Qxf7#',
  'Play Black to reconstruct the error. First defend e5. Then see why attacking the queen too soon loses. Revisit Stop Scholar’s Mate to find the repair.',
  'The final knight move attacked the queen but did nothing about mate on f7. Interposing with the g-pawn defends against both attackers working together.',
  [
    [
      'Match White’s central pawn.',
      'Use the e-pawn.',
      'You occupy the centre and open the bishop’s diagonal.',
      'The queen eyes both e5 and f7.',
    ],
    [
      'Defend e5 while developing your queenside knight.',
      'Take the knight from b8 towards the centre.',
      'The knight protects e5.',
      'The bishop adds a second attack on f7.',
    ],
    [
      'Recreate the mistake. Attack the queen with the other knight.',
      'Move the knight from g8 to f6.',
      'The queen can ignore that threat. Can you predict the immediate finish?',
      'White takes f7. The bishop protects the queen from capture by the king.',
    ],
  ],
)
drill(
  5,
  'legal-black',
  'Légal’s Trap · take the bait',
  after('Nxe5', legal),
  'Bxd1 Bxf7+ Ke7 Nd5#',
  'Play Black. For this reconstruction, ignore the danger and take the queen. Next revisit Decline Légal’s Trap.',
  'Counting the queen gives the wrong answer. You had to test White’s forcing checks before deciding whether the queen was safe to take.',
  [
    [
      'Accept the bait with your bishop.',
      'Follow the long diagonal through f3.',
      'Your bishop takes a queen, but your king is still in the centre.',
      'The bishop checks from f7. A knight now covers the bishop.',
    ],
    [
      'Find the only legal king move.',
      'Test the e-file.',
      'The king walks onto a square a second knight can attack.',
      'The knight on d5 gives mate. The black king has no safe destination.',
    ],
  ],
)
drill(
  5,
  'opening-test',
  'Prevent the pin from failing',
  after('e4 e5 Nf3 d6 Bc4 Bg4 Nc3'),
  'Nc6',
  'Play Black one move before a similar trap. Give the e5 pawn another defender while developing a new piece.',
  'If White now takes on e5 with the knight, check the reply ...Nxe5. The queen capture can wait.',
  [
    [
      'Develop a knight to reinforce e5.',
      'Which knight attacks e5 from a natural square?',
      'The b8 knight now protects e5. Your bishop can stop pretending the f3 knight is unable to move.',
    ],
  ],
)

drill(
  6,
  'relative',
  'A relative pin',
  '3q2k1/8/3n4/8/8/8/8/R5K1 w - - 0 1',
  'Rd1',
  'Look for two enemy pieces on one file. A relative pin makes moving the front piece expensive, but still legal.',
  'The queen can be lost. The king cannot be left in check. That difference separates a relative pin from an absolute one.',
  [
    [
      'Pin the knight to the queen.',
      'The rook needs to attack both pieces along one file.',
      'If the knight simply moves, the rook sees the queen. Always check for a counter-threat before counting material.',
    ],
  ],
)
drill(
  6,
  'deflect',
  'Deflect the king',
  '8/5k2/6R1/5pKp/7P/5rP1/8/8 b - - 0 1',
  'Rxg3+ Kf4 Rxg6',
  'White’s king guards the rook. Find a check that drives the king away and opens the file.',
  'Deflection asks one defender to leave its post. A check often gives it no time to return.',
  [
    [
      'Capture with check.',
      'Open the g-file.',
      'The king must answer. The rook on g6 cannot capture down the file while its own king stands in the way.',
      'The king steps away, leaving the rook behind.',
    ],
    [
      'Take the target that lost its guard.',
      'Follow the same file.',
      'The rook falls after its defender moved out of range.',
    ],
  ],
)
drill(
  6,
  'magnet',
  'Decoy on the last rank',
  '2R3nk/5ppp/8/3p4/8/8/5PPP/2R3K1 w - - 0 1',
  'Rxg8+ Kxg8 Rc8#',
  'Two white rooks share an open file. Can a sacrifice put the king on a square the other rook can attack?',
  'A decoy attracts a piece onto a bad square. Count the escape squares before offering material.',
  [
    [
      'Sacrifice a rook with check.',
      'Remove the knight on the last rank.',
      'The rook gives itself up to pull the king onto g8, in front of its own pawns.',
      'Black takes the first rook. The second one has a clear path.',
    ],
    [
      'Finish with the remaining rook.',
      'Return to the starting square of your first rook.',
      'The black pawns keep their own king in the line of fire.',
    ],
  ],
)
drill(
  6,
  'interference',
  'Cut the connection',
  '4k3/2r3pp/p1n5/8/2Q5/4q3/PP4PP/3R3K w - - 0 1',
  'Qg8+ Ke7 Qxg7+',
  'Black’s rook guards g7 along rank seven. Use a check to lure the king onto the guard’s line.',
  'Interference means interrupting the line between defender and target. The blocking piece may belong to either side.',
  [
    [
      'Check the king along the eighth rank.',
      'Enter from c4 along the long diagonal.',
      'The queen gives check from the back rank. Watch which reply breaks the link between c7 and g7.',
      'The king blocks the rook’s vision of g7.',
    ],
    [
      'Capture the abandoned pawn with check.',
      'Look just below your queen.',
      'The king is in the way of its own rook.',
    ],
  ],
)
drill(
  6,
  'clear',
  'Make room',
  '6R1/pp4P1/4k3/2qp4/8/1P6/PK6/8 w - - 0 1',
  'Re8+ Kd7 g8=Q',
  'Your own rook sits on the promotion square. Vacate it without giving Black time to interfere.',
  'Clearance is about the square you leave. Ask who can use it immediately.',
  [
    [
      'Clear the path with check.',
      'Use the black king’s file.',
      'The rook moves with check and makes space for the pawn.',
    ],
    [
      'Use the vacated square.',
      'Choose the piece combining rook and bishop moves.',
      'The promotion comes before Black can blockade the pawn.',
    ],
  ],
)
drill(
  6,
  'zwischenzug',
  'An in-between move',
  'r3k2r/pp1q1ppp/8/3Qb3/8/2N5/P4PPP/R3K2R b KQkq - 0 14',
  'Bxc3+ Kf1 Qxd5',
  'The queens face each other. Before exchanging, can you win something with a check that demands a response?',
  'The in-between move is sometimes called a zwischenzug. Look for forcing moves before an expected exchange.',
  [
    [
      'Take the knight with check.',
      'The bishop has a line from e5 through c3 to e1.',
      'The queen trade waits. Black uses the attacked knight to force a response.',
    ],
    [
      'Take the exposed queen.',
      'Return to the d-file confrontation.',
      'With the knight gone the white queen has lost its protection.',
    ],
  ],
)
drill(
  6,
  'overload-test',
  'One guard, two jobs',
  '3q2k1/3r1ppp/8/8/8/8/8/R2R2K1 w - - 0 1',
  'Rxd7',
  'The rook on d7 looks defended. Test whether its defender really has time to recapture.',
  'An overloaded piece cannot do two jobs at once. Check what each defender would abandon if it captured.',
  [
    [
      'Take the enemy rook.',
      'Study the back rank after each possible recapture.',
      'After ...Qxd7, Ra8+ leaves ...Qe8 and Rxe8 mate. The queen is needed on the back rank.',
    ],
  ],
)

drill(
  7,
  'mate-test',
  'Open the last line',
  'r5k1/5ppp/8/8/4R3/8/5PPP/4R1K1 w - - 0 1',
  'Re8+ Rxe8 Rxe8#',
  'Black’s rook guards the back rank. Calculate how two attacking rooks can overwhelm it.',
  'Remove one guard with a forcing move and calculate where the second attacker enters.',
  [
    [
      'Check from the e-file.',
      'The rook on e4 has a clear path.',
      'The first rook draws the defender across the board.',
    ],
    [
      'Find mate with your other rook.',
      'Follow its open file.',
      'The back rank is sealed and the rook has no route to intercept this check.',
    ],
  ],
)

drill(
  8,
  'qg',
  'Queen’s Gambit as White',
  after('d4 d5'),
  'c4 dxc4 e3 Nf6 Bxc4',
  'Black occupies d5. Offer a wing pawn to loosen the centre and create room for your pieces.',
  'In the Accepted variation plan to recover c4 through development. If Black defends d5 with e6 instead, develop your queen’s knight and increase pressure.',
  [
    [
      'Attack d5 with the adjacent c-pawn.',
      'Two squares from c2.',
      'Black must decide whether to hold the centre or take your pawn.',
      'Accepting leaves Black’s pawn on a vulnerable flank square.',
    ],
    [
      'Open the light bishop’s path while supporting d4.',
      'A one-square pawn move is enough.',
      'e3 frees the bishop and reinforces your centre.',
    ],
    [
      'Recover the pawn while developing.',
      'Follow the diagonal from f1.',
      'You now have a bishop aimed at f7 and a pawn on d4.',
    ],
  ],
)
drill(
  8,
  'deviation',
  'When the Italian plan changes',
  after('e4 e5 Nf3 Nf6'),
  'Nxe5 d6 Nf3 Nxe4 d4',
  'Black attacked e4 instead of defending e5. Slow down and compare capturing with defending your pawn.',
  'This is one line of the Petroff Defence. When both centre pawns fall, development and control of the open files matter more than following an Italian move order.',
  [
    [
      'Try taking the exposed e-pawn.',
      'Which knight already attacks e5?',
      'Your knight takes a pawn and steps into the centre.',
      'Black attacks your knight before recovering material.',
    ],
    [
      'Retreat towards your own king.',
      'Return to the square just vacated.',
      'The knight remains active without offering a target to another pawn.',
      'Black recovers the pawn. The enemy knight may become a target.',
    ],
    [
      'Take the centre with a two-square pawn move.',
      'Give your dark-squared bishop a way out.',
      'The pawn on d4 controls e5 and c5. Next develop pieces that can challenge the knight.',
    ],
  ],
)
drill(
  8,
  'plans-test',
  'A central break against the London',
  after('d4 Nf6 Bf4 d5 e3'),
  'c5 c3 Nc6',
  'Play Black. White’s bishop is outside the pawn chain. Challenge d4 and develop a second piece against it.',
  'If White takes on c5, consider opening the f8 bishop with e6. If White reinforces d4, develop while keeping the tension.',
  [
    [
      'Choose the c-pawn break.',
      'Aim a pawn at d4 from the side.',
      'The move asks White to defend the centre or accept a change in pawn structure.',
    ],
    [
      'Develop another attacker of d4.',
      'Find the unused knight.',
      'The new knight pressures d4 and supports a possible ...e5 break.',
    ],
  ],
)

drill(
  9,
  'sleeping',
  'Improve the least active piece',
  after('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6'),
  'Nc3 O-O Bg5',
  'Which plan would you choose? Start a wing attack, or bring the sleeping queenside pieces into play?',
  'Improve the worst piece before moving an active piece again. A plan should account for the opponent’s development too.',
  [
    ['Bring the unused knight towards the centre.', 'Look at b1.', 'The knight supports e4 and controls d5.'],
    [
      'Develop your last bishop with a pin.',
      'Which square would aim through f6 at d8?',
      'The bishop adds pressure without moving another pawn in front of your king.',
    ],
  ],
)
drill(
  9,
  'bishop-pair',
  'Give the bishops space',
  '6k1/pp3ppp/2n5/3p4/4P3/2B5/PP3PPP/1B4K1 w - - 0 1',
  'exd5 Ne7 d6',
  'Which plan would you choose? Push past the enemy pawn or exchange it to open a diagonal for a bishop pair?',
  'Bishops on opposite colours work well together in open positions. Before opening lines, check whose pieces gain the most.',
  [
    [
      'Exchange centre pawns.',
      'The bishop on b1 wants a clear path through e4.',
      'Moving the pawn off e4 opens the bishop’s path from b1 to h7. The pawn on d5 can now run past Black’s pawns.',
    ],
    [
      'Take more space and attack the knight.',
      'Push your new passer.',
      'The d-pawn attacks e7. The knight must consider retreating or finding a counter-threat.',
    ],
  ],
)
drill(
  9,
  'plan-test',
  'Resist the pawn',
  '4r1k1/p4ppp/8/8/8/R7/5PPP/6K1 w - - 0 1',
  'h3 Re1+ Kh2',
  'Which plan would you choose? Grab the pawn immediately or give the king an escape against the rook threat?',
  'Count the opponent’s checks before taking a gift. A quiet pawn move can solve the urgent problem.',
  [
    [
      'Move the h-pawn a single step.',
      'Look for an escape near your king.',
      'After Rxa7, ...Re1 would be mate. The pawn move creates space and prepares the capture.',
    ],
    [
      'Step out of check using the new square.',
      'The h-file now has room.',
      'The escape worked. Black’s check is no longer mate.',
    ],
  ],
)

drill(
  10,
  'queen-box',
  'Queen and king mate',
  'k7/8/2K5/8/8/8/8/2Q5 w - - 0 1',
  'Qb2 Ka7 Qb7#',
  'Use the queen to make a smaller box around the enemy king. Leave a legal move until you are ready to check.',
  'Once your king supports the checking square, place the queen beside the enemy king. A queen that cannot be taken can cover every adjacent square.',
  [
    [
      'Put the queen on the b-file, one row up.',
      'A short diagonal move cuts off b8.',
      'The queen seals the b-file. Black has one square left on the a-file.',
    ],
    [
      'Deliver mate with a protected queen.',
      'Which square beside the king does your own king cover?',
      'Your king guards b7. The queen controls a6, a7 and a8.',
    ],
  ],
)
drill(
  10,
  'keys',
  'Key squares',
  '5k2/8/8/3K4/8/4P3/8/8 w - - 0 1',
  'Ke6 Ke8 e4',
  'For a central pawn on its third rank, look two rows ahead. A king on one of those three key squares can support promotion with accurate play.',
  'Advance your king first when possible. The pawn gives you spare turns to keep the opposition.',
  [
    [
      'From a key square, step diagonally forward towards the enemy king.',
      'Keep an open route up the e-file.',
      'Your king reaches the sixth rank well ahead of the pawn.',
    ],
    [
      'Bring the pawn one step closer.',
      'The king already controls the approach.',
      'The pawn advances while your king keeps the defender at a distance.',
    ],
  ],
)
drill(
  10,
  'distant',
  'The outside passed pawn',
  '8/5pp1/5k2/P7/6K1/8/5PP1/8 w - - 0 1',
  'a6 Ke6 a7 Kd7 a8=Q',
  'The kingside pawns face one another. A distant passed pawn forces the defending king to look across the board.',
  'When the opposing king cannot catch a distant pawn, push it. If it can, calculate whether your king can take the pawns it abandons.',
  [
    [
      'Start the race.',
      'Use the pawn with no enemy pawn in its way.',
      'A pawn on a6 has two moves left. The king cannot reach the promotion square in time.',
    ],
    ['Keep going.', 'Count how far the king is from a8.', 'One more step will make a queen.'],
    [
      'Complete promotion.',
      'Choose a queen.',
      'The race finishes with a queen while the king is still too far away.',
    ],
  ],
)
drill(
  10,
  'lucena',
  'Lucena · build a bridge',
  '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1',
  'Rd1+ Ke7 Rd4 Ra1 Kc7 Rc1+ Kb6 Rb1+ Kc6 Rc1+ Kb5 Rb1+ Rb4',
  'White can win. The king stands on the pawn’s promotion square. First prepare shelter from the enemy rook.',
  'Build the bridge before walking the king out. The rook on b4 is protected. Exchanging rooks lets the pawn promote.',
  [
    [
      'Drive the king away with a check on its file.',
      'Slide the rook one square towards d1.',
      'The defending king is forced away from c7.',
    ],
    [
      'Prepare a shield on the fourth rank.',
      'Keep the rook on the d-file.',
      'The rook will slide sideways when the king reaches the fifth rank.',
      'Black waits, ready to attack from behind.',
    ],
    [
      'Clear the promotion square while guarding the pawn.',
      'The c-file is available now.',
      'The king escapes towards c7.',
    ],
    ['Step back on the pawn’s file.', 'Use b6.', 'The pawn remains guarded.'],
    [
      'Cross to the c-file, staying on this rank.',
      'Use c6 to draw another check.',
      'The rook must leave the pawn’s file to give check.',
    ],
    [
      'Get close enough to defend a blocking rook.',
      'Move towards b4.',
      'Your king now guards the future shield.',
    ],
    [
      'Build the bridge by blocking the check.',
      'Bring the rook from d4 onto the b-file.',
      'The king protects the rook on b4. Black can no longer check along this file without giving up the rook.',
    ],
  ],
)
drill(
  10,
  'philidor',
  'Philidor · hold the draw',
  '8/8/8/8/4pk2/R7/1r6/4K3 w - - 0 1',
  'Rc3 Ra2 Rb3 e3 Rb8 Kf3 Rf8+ Ke4 Re8+',
  'White can draw. The king stands on the promotion square. Keep the black king off your third rank until the pawn advances.',
  'Once the pawn reaches e3 the king cannot hide there. Check from behind with plenty of distance and keep the king in front of the pawn.',
  [
    [
      'Wait on the third rank, two squares towards the centre.',
      'Aim for c3.',
      'The rook prevents the king from supporting the pawn from f3.',
    ],
    [
      'Stay on that rank and shift left one file.',
      'Use b3.',
      'There is still no route in for the enemy king.',
      'The pawn moves to your third rank. You can switch methods.',
    ],
    [
      'Go to the far end of the same file.',
      'Leave room for checks from behind.',
      'The attacking king no longer has e3 as a shelter.',
    ],
    ['Check from behind.', 'Match the black king’s file.', 'Black cannot advance safely while checked.'],
    [
      'Keep checking on the new file.',
      'Match e4 from the eighth rank.',
      'The king has no cover while it tries to support its pawn.',
    ],
  ],
)
drill(
  10,
  'race-test',
  'Win the promotion race',
  '8/7p/3K4/8/7k/8/P7/8 w - - 0 1',
  'a4 h5 a5 Kg4 a6 h4 a7 h3 a8=Q',
  'Both sides have a passed pawn. Count every move, including the option to move two squares at the start.',
  'Compare the position after promotion, too. A checking promotion can win a race even when both pawns seem equally fast.',
  [
    [
      'Begin with the fastest pawn move.',
      'Use a pawn’s initial two-square option.',
      'The double step saves one turn.',
    ],
    ['Keep the initiative.', 'Follow the a-file.', 'Your pawn leads while Black’s king is still in the way.'],
    ['Advance again.', 'Count two steps after this move.', 'The king cannot catch you.'],
    ['Reach the seventh rank.', 'Push the outside pawn.', 'There is one move left.'],
    [
      'Promote to the strongest piece.',
      'Use the last square on the a-file.',
      'White queens with time to defend against the h-pawn.',
    ],
  ],
)

const opening = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7'
const opera = base[10].lessons[2]
const initial = new Chess().fen()
drill(
  11,
  'opera',
  'Model game · at the opera',
  initial,
  opening + ' ' + opera.steps.map((s) => s.move).join(' '),
  'Paris, 1858. Play Morphy’s complete game against the Duke of Brunswick and Count Isouard. Notice how often development also creates a threat.',
  'Morphy valued time more than a loose pawn. Replay the game from Black’s side in Review. Find a moment to prioritise king safety.',
  [
    [
      'Open the centre with the king’s pawn.',
      'Give the bishop and queen paths.',
      'A central pawn takes space.',
    ],
    ['Develop with a threat to e5.', 'Move the king’s knight.', 'A new piece attacks the central pawn.'],
    [
      'Challenge the centre with the queen’s pawn.',
      'Occupy d4.',
      'An exchange may open lines while Black is still uncastled.',
      'The bishop pins your knight to the queen.',
    ],
    ['Exchange the pawn on e5.', 'Use your d-pawn.', 'You open the d-file with a threat to Black’s queen.'],
    ['Recapture with the queen.', 'Preserve the pawns near the king.', 'The queen looks directly at f7.'],
    ['Develop a bishop to attack f7.', 'Use the diagonal from c4.', 'Queen and bishop now share a target.'],
    [
      'Make a double attack on b7 and f7.',
      'Slide the queen along the third rank.',
      'The queen joins the bishop on the a2–g8 diagonal.',
      'The queen defends f7 but blocks the bishop on f8.',
    ],
    ...opera.steps
      .filter((s) => !s.auto)
      .map((s, i) => [s.prompt, s.hint, s.why, opera.steps[2 * i + 1]?.why]),
  ],
)
drill(
  11,
  'simple',
  'Find a simple answer',
  '6k1/5ppp/8/8/8/2Q5/5PPP/2r3K1 w - - 0 1',
  'Qxc1',
  'Before touching anything, identify the check and compare two replies. Can the king leave? Can an attacker be taken?',
  'Calculation starts with legal candidates. When a simple move wins a rook, do not force a complicated line.',
  [
    [
      'Remove the source of check.',
      'Follow the c-file towards your king’s rank.',
      'The queen removes the checking rook. The king could not simply move through its own wall of pawns.',
    ],
  ],
)

drill(
  11,
  'calc-test',
  'Three waves of attack',
  '2qr2k1/5ppp/8/8/8/4R3/4RPPP/4Q1K1 w - - 0 1',
  'Re8+ Rxe8 Rxe8+ Qxe8 Qxe8#',
  'Before moving, imagine three checks on one square. Which pieces can answer each? Count attackers and defenders in order.',
  'In a forced sequence, remove the captured pieces from your mental board and follow the newly opened lines all the way back.',
  [
    [
      'Begin the back-rank attack.',
      'Look up the file shared by both rooks.',
      'The first rook checks. A defender must take it.',
    ],
    [
      'Maintain the attack before the king can escape.',
      'Recapture with another check.',
      'A rook on the same file replaces the first. The queen now has to intervene.',
    ],
    [
      'Finish with your third attacker.',
      'Which line just opened?',
      'The queen checks along the back rank and no defender can step in.',
    ],
  ],
)
drill(
  12,
  'time',
  'Budget the next move',
  after('e4 e5 Nf3 Nc6 Bc4 Bc5'),
  'O-O d6 d3',
  'You have a 15-minute game with 10 seconds added after each move. Spend a short moment checking what the bishop on c5 attacks. Compare castling with chasing a pawn.',
  'Check your clock after each move. Save time in familiar positions and spend more when king safety or an irreversible decision is involved.',
  [
    [
      'Choose the move that secures your king.',
      'Check the route through f1.',
      'Your king is safer and the rook is near the centre.',
    ],
    [
      'Defend your centre and let the c1 bishop out.',
      'One step with your d-pawn is enough.',
      'The e4 pawn gains support and the bishop has a new diagonal.',
    ],
  ],
)
drill(
  12,
  'rally',
  'Recover from a mistake',
  '6k1/5ppp/8/8/8/5q2/5PPP/4R1K1 w - - 0 1',
  'Re8#',
  'White is down a queen for a rook. Take a breath. What checks does White have before reacting to the queen?',
  'After a mistake, evaluate the board you have now. The last decision is fixed. Your next decision is still yours.',
  [
    [
      'Find a forcing move before defending.',
      'Who guards the enemy king’s row?',
      'The black queen is too far away to block and its own pawns prevent escape.',
    ],
  ],
)
drill(
  12,
  'loss',
  'Analyse a loss',
  after('e4 e5 Bc4 Nc6 Qh5'),
  'g6 Qf3 Nf6',
  'Imagine losing to an early queen attack. Rewind one turn before the final capture. Write down the threat in your own words before testing the repair.',
  'In Review, mark the earliest choice you could change. Save that position as a retry. Tomorrow, name the threat before moving.',
  [
    [
      'Attack the queen while shutting the route to f7.',
      'Choose a pawn move on the kingside.',
      'The attack is blocked while e5 is protected.',
    ],
    [
      'Stop the renewed threat with development.',
      'Look at the f-file between the queenside attacker and f7.',
      'The knight blocks the queen’s line. Black can complete development.',
    ],
  ],
)
drill(
  12,
  'repertoire',
  'Build a small repertoire',
  after('e4 c6 d4 d5'),
  'exd5 cxd5 Bd3',
  'Choose one plan against the Caro-Kann. Here White exchanges in the centre. Identify a formation you would recognise in your next game.',
  'Keep one reliable White opening and an answer to e4 and d4 as Black. In Review save a branch for an unfamiliar reply and explain its purpose.',
  [
    ['Exchange central pawns.', 'Capture on d5.', 'The exchange defines the central pawn structure.'],
    [
      'Develop the light bishop towards the kingside.',
      'Aim through h7 from d3.',
      'The bishop points at h7. Next consider developing your knights and castling.',
    ],
  ],
)
drill(
  12,
  'club-test',
  'Model game · Légal’s Trap',
  initial,
  'e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#',
  'Play a model miniature based on Légal’s Trap. Your opponent can decline the queen. Treat the line as a test of calculation.',
  'Set up a slow game. Make a final blunder check before every move, then review one difficult decision and save a retry.',
  [
    ['Open with the king’s pawn.', 'Occupy e4.', 'The move takes space in the centre.'],
    ['Attack the central pawn with development.', 'Bring the king’s knight closer.', 'You attack e5.'],
    [
      'Develop the bishop towards f7.',
      'Think Italian Game.',
      'The bishop aims at a weak point near the enemy king.',
    ],
    [
      'Develop your remaining knight.',
      'Choose the central square on the c-file.',
      'Both knights can now support an attack.',
    ],
    [
      'Test the central knight capture in this sample line.',
      'Move the pinned knight to e5.',
      'This is risky. Black could take your knight with the c6 knight instead.',
      'Black grabs the queen and overlooks danger.',
    ],
    ['Give a forcing check with your bishop.', 'Use the f7 weakness.', 'The king must leave the back rank.'],
    [
      'Deliver mate with the other knight.',
      'Find a check attacking e7.',
      'The bishop and both knights work together. A queen advantage cannot rescue the trapped king.',
    ],
  ],
)

if (!process.exitCode) {
  fs.writeFileSync(
    new URL('../content/extension.json', import.meta.url),
    JSON.stringify(extra, null, 2) + '\n',
  )
  console.log('Wrote', extra.flatMap((c) => c.lessons).length, 'additional lessons')
}
