import type { Lesson } from './academy'

// These cues point back to the board. They are shown only after the learner
// has tried the recall question, so they can refer to moves already played.
export const lessonHints: Record<string, string> = {
  'c01-l01': 'A rook can do this again on a later turn, so look at the clear squares d5 and d6.',
  'c01-l02': 'Your rook is on f3 now, but which black piece was there before it arrived?',
  'c01-l03': 'Compare the shading of c1, d2 and e3 as you follow the bishop.',
  'c01-l04': 'Pause on a4 and see whose turn came between the queen’s two trips.',
  'c01-l05': 'Look at the pawns on f2, g2 and h2 after the knight lands.',
  'c01-l06': 'Imagine lifting the piece on e6 and see if your pawn could take another step.',
  'c01-l07': 'Did your pawn change columns to capture on e5 or stay in front of the pawn on d5?',
  'c01-l08': 'Count how many steps it would take the king on c4 to reach d3.',
  'bw-board-test': 'Compare the letter and number of c2 with each target, f2 and f7.',

  'c02-l01': 'Look for the black rook on h8 after the king reaches g1.',
  'c02-l02': 'Trace the e-file from e8 toward row 1 and stop at the first piece you meet.',
  'c02-l03': 'After the rook lands on c2, check whether anything still attacks e1.',
  'c02-l04': 'Check who is already standing on f7, g7 and h7.',
  'c02-l05': 'From c7, try to reach a8 in a single straight or diagonal line.',
  'c02-l06': 'Imagine Black taking the queen on b7 and look one step toward c6.',
  'bw-two-checks': 'Cover the rook’s line with a finger and see what the bishop on b4 still attacks.',
  'bw-safety-test': 'Trace a line from h4 to h1 and see where g2 sits beside it.',

  'c03-l01': 'Imagine the king had left e1 and walked back before you tried to castle.',
  'c03-l02': 'Follow the king from e1 to c1 and count which squares its feet touched.',
  'c03-l03':
    'If you had moved your king first, would Black’s double step still be the last move when your turn came?',
  'c03-l04': 'Check whose turn it is as soon as the new queen appears on c8.',
  'c03-l05': 'Picture the L-shaped jumps from f8 toward h7 and d7.',
  'bw-transit':
    'Follow the enemy rook from f8 toward row 1 and find where it crosses the king’s short route.',
  'bw-window': 'Compare your options on c6 just before and just after you played f3.',
  'bw-promote-test': 'Imagine two pawns reaching the last row in the same game and choosing the same piece.',

  'c04-l01': 'Did Black get a turn between the king reaching g1 and the rook reaching f1?',
  'c04-l02': 'Compare what you gained on a7 with what you could have taken on g1.',
  'c04-l03': 'Could the black pawn on c7 take your queen if she had captured on d6?',
  'c04-l04': 'Which step was a capture on the pawn’s path from d2 to d3 and then to e4?',
  'c04-l05': 'Imagine a rook returning home after moving and ask whether castling is still available.',
  'bw-disambiguation': 'Both knights could land on d2, so look for the part that tells you where one began.',
  'bw-draw-clock':
    'The rook gave check on a8 and the count went up, so think about changes that cannot be undone.',
  'bw-dead-test':
    'Give both players as many turns as they want and see if even a helpful opponent could be mated.',

  'c05-l01': 'Compare the pawns around g1 and the rook’s new view from f1.',
  'c05-l02': 'Trace h4 to e1, then look for any white piece that could reach g3 in time.',
  'c05-l03': 'Follow the queen’s path from h4 toward e1 and stop at the first occupied square.',
  'c05-l04': 'Trace a diagonal from c4 toward the queen’s landing square.',
  'c05-l05': 'Before the knight reaches f6, follow the queen’s line from f3 toward f7.',
  'c05-l06': 'Try to find a square between the knight on d5 and the king on e7 where a defender could stand.',
  'bw-decline-legal':
    'If you had left the knight at e5, which square near your king could it have protected?',
  'bw-fool-white': 'Trace the queen’s path from h4 back to e1 and notice where it crosses row 2.',
  'bw-scholar-black': 'Which bishop guards the queen after her last move from h5 to f7?',
  'bw-legal-black': 'What did your king have to do after the white bishop checked from f7?',
  'bw-opening-test': 'Trace the L-shaped jump from c6 toward the centre pawn White wants to take.',

  'c06-l01':
    'Think back to the check from d7 and ask which target Black had to save before the knight took the queen at b8.',
  'c06-l02': 'Trace the pawn’s earlier attack from d5 to both diagonals on row 6.',
  'c06-l03': 'Lift the knight from e7 in your mind and trace the rook’s view from e1.',
  'c06-l04': 'After the capture on a8, count which pieces are left to help the white king.',
  'c06-l05': 'Trace the column the knight left when it jumped from e4 to d6.',
  'c06-l06': 'Could the knight you took at f7 have jumped from there to d8?',
  'bw-relative': 'Trace the rook’s line through d6 and check whether the king on g8 is on it.',
  'bw-deflect': 'Compare who guarded the rook on g6 before the check and who can reach it after the reply.',
  'bw-magnet': 'Watch where the black king lands after taking the first rook.',
  'bw-interference': 'Trace the seventh row from c7 to g7 and pause on e7.',
  'bw-clear': 'What was on g7 before your new queen arrived on g8?',
  'bw-zwischenzug': 'Which defender did Black take at c3 before taking the queen at d5?',
  'bw-overload-test': 'Imagine the queen taking on d7 and look for a new entry square for the rook on a1.',

  'c07-l01': 'Check the three squares directly in front of the king on g8.',
  'c07-l02': 'Trace the seventh and eighth rows separately after the final check.',
  'c07-l03': 'Count two L-shaped jumps from f6, one toward h7 and one toward g8.',
  'c07-l04': 'Look at the colours of the pieces sitting on g8, g7 and h7.',
  'c07-l05': 'Compare the letter of the rook’s square h5 with the letter of the king’s square h7.',
  'bw-mate-test': 'Trace the second rook’s route from e1 to e8 and recall what happened to the first rook.',

  'c08-l01': 'Count how many white pieces have left their starting squares by the time the king reaches g1.',
  'c08-l02': 'Imagine the pawn already on e3 and trace the bishop’s trip from c1 to f4.',
  'c08-l03': 'Look for the missing black pawn and trace its old column toward White’s camp.',
  'c08-l04': 'Find the black piece whose way out through d7 is cut short by the pawn on e6.',
  'c08-l05': 'Which square on the bishop’s route from c8 to f5 does your pawn occupy now?',
  'bw-qg': 'Look along the diagonal from f1 to c4 after the pawn leaves e2.',
  'bw-deviation': 'Which pawn did the black knight capture when it jumped from f6 to e4?',
  'bw-plans-test': 'Find the square the black pawn on c5 and the knight on c6 both attack.',

  'c09-l01': 'From c5 and e5, trace the direction Black’s pawns can actually capture.',
  'c09-l02': 'Stand on d7 and look both ways along the row toward b7 and f7.',
  'c09-l03': 'Imagine the pawn still on h2 when the black rook gives check on e1.',
  'c09-l04': 'Once the pawn leaves d5, trace the path from d1 all the way to d8.',
  'c09-l05': 'As soon as the queen appears on a8, look along row 8 toward the black king.',
  'bw-sleeping': 'Compare the pieces on b1 and c1 before the plan with their new jobs on c3 and g5.',
  'bw-bishop-pair': 'Trace the path from b1 to h7 before and after the pawn leaves e4.',
  'bw-plan-test': 'Imagine taking the pawn on a7 and give Black a free look at e1.',

  'c10-l01': 'Count the steps from b8 to a7 when White’s pawn gives check.',
  'c10-l02': 'Imagine Black taking the new queen and look one step from e8 toward f7.',
  'c10-l03': 'After the possible king move to e6, check whether anything attacks e8 itself.',
  'c10-l04': 'Trace the three squares on the g-column that the king on f7 can reach.',
  'c10-l05': 'Trace your rook’s route from a1 to a7 and remember where the pawn was.',
  'c10-l06': 'Count the pieces left after the knight takes on e7 and try to cover all the king’s exits.',
  'bw-queen-box': 'Imagine the black king taking on b7 and check which white piece is one step away.',
  'bw-keys': 'Where was your king when the pawn finally moved from e3?',
  'bw-distant': 'Count the steps from f6 to a8 and compare them with the pawn’s three steps.',
  'bw-lucena': 'Imagine Black taking the rook on b4 and look for a white piece that can take back.',
  'bw-philidor': 'Notice when e3 stops being a hiding place for the black king.',
  'bw-race-test': 'Count the turns White needed to get from a2 to a4.',

  'c11-l01': 'Try covering a7 as well as b7 and b8 before you give check, then look for a legal reply.',
  'c11-l02': 'What did the bishop’s move to b8 uncover along the h-file?',
  'c11-l03': 'Follow the knight from d7 to b8 and see which path opened for the rook from d1.',
  'c11-l04': 'When the bishop leaves h2, look along the column it just cleared.',
  'bw-opera': 'Notice how often Black has to answer an attack just as another white piece joins in.',
  'bw-simple': 'Compare the king’s crowded corner with the queen’s clear path from c3 to c1.',
  'bw-calc-test': 'Cross off each captured rook and follow the e-column all the way back to row 1.',
  'bw-time': 'Compare a familiar developing move with a pawn push that changes your king’s shelter forever.',
  'bw-rally': 'Before worrying about Black’s queen, look for a single move that leaves the king no reply.',
  'bw-loss': 'Step back to the moment Black could still stop the queen and bishop from meeting on f7.',
  'bw-repertoire': 'If Black answers differently, ask what your bishop would actually do on d3 now.',
  'bw-club-test': 'Imagine Black taking the knight on e5 instead of capturing your queen at d1.',
}

// Give the first chapter its own short explanations. Later corrections use
// the lesson's board facts, with a more direct answer when the takeaway
// introduces a different idea or the last move is only part of the story.
const explanations: Record<string, string> = {
  'c01-l01': 'The rook went straight through empty d5 and d6 to d7. It can travel that far on any turn.',
  'c01-l02': 'The knight was on f3. Your rook captured it and now occupies f3.',
  'c01-l03': 'The bishop crossed from c1 to h6 on one diagonal, always on the same colour.',
  'c01-l04': 'The queen went diagonally to a4, waited for Black’s move, then went straight to a6.',
  'c01-l05': 'The knight jumped from g1 to f3 in an L shape. Every pawn stayed put.',
  'c01-l06': 'The pawn on e6 blocks the way from e5. A pawn can keep walking when the square ahead is empty.',
  'c01-l07':
    'From d4 the pawn captured on e5, one step forward and across. It could not take straight ahead on d5.',
  'c01-l08': 'The black king on c4 controls d3 from one step away. The white king is safe on d2.',
  'bw-board-test': 'The rook could reach f2 along row 2. Getting from c2 to f7 would require a turn.',
  'c02-l01': 'The rook still attacks the h-column. The king stepped sideways from h1 to safety on g1.',
  'c02-l02': 'The bishop on e2 stands between the rook and the king, so the rook’s attack stops there.',
  'c02-l05': 'Black has no move, but the queen on c7 misses a8. That makes this a draw by stalemate.',
  'c02-l06': 'The white king on c6 guards b7, so the black king cannot capture the checking queen.',
  'bw-two-checks':
    'The rook and bishop both attacked e1. Moving the king off both lines stopped both checks at once.',
  'bw-safety-test': 'The rook attacks along the h-file from h4. Stepping to g2 takes the king off that line.',
  'c03-l01': 'Once the king has moved, it loses the right to castle for the rest of the game.',
  'c03-l02': 'The king only touched e1, d1 and c1. The rook can cross b1 even though Black attacks it.',
  'c03-l03':
    'You moved from e5 to d6. The black pawn disappeared from d5. En passant works only on the very next move.',
  'c03-l04': 'The pawn became a queen as it landed on c8. Black gets the next turn.',
  'c03-l05':
    'From f8 the knight checked Black’s king at h7. When the king escaped, your knight took the queen at d7.',
  'bw-transit': 'The rook on f8 attacked f1. Your king took the safe route through d1 instead.',
  'bw-window':
    'Playing f3 let the chance to capture on c6 expire. After Black moved the king, only a straight pawn step was left from d5.',
  'bw-promote-test': 'A pawn can become a queen even if your first queen is still on the board.',
  'c04-l01': 'Castling moves the king and rook together. Black gets a turn only after both have moved.',
  'c04-l03': 'The pawn on c7 guards d6. Your queen took the knight at g4 instead, beyond that pawn’s reach.',
  'c04-l04': 'Your pawn went from d3 to e4 to recapture the bishop. Each side lost a piece of similar value.',
  'c04-l05': 'The same side must move with the same legal options, including castling and en passant.',
  'bw-draw-clock': 'Every pawn move or capture restarts the count. A check alone leaves it running.',
  'bw-dead-test': 'Even if both players help each other, one bishop and a king cannot mate a lone king.',
  'c05-l03': 'The pawn on g3 broke the queen’s diagonal from h4 to e1 and stopped the check.',
  'c05-l05': 'From f3 the queen still aimed at f7. The knight on f6 blocked that new route.',
  'bw-fool-white': 'The pawn that started on f2 had moved to f3, opening the queen’s route to e1.',
  'bw-legal-black': 'Taking the queen gave White time for a bishop check on f7 and a knight mate on d5.',
  'bw-opening-test': 'The knight on c6 can take back on e5 if White captures the pawn there.',
  'c06-l01': 'The knight checked the king and threatened the queen. Black had to answer the check first.',
  'c06-l02': 'From d5 the pawn attacked both c6 and e6, forcing Black to choose what to save.',
  'c06-l05': 'The knight’s jump cleared the e-column and revealed the rook’s check from e1.',
  'bw-relative': 'Moving the knight risks the queen on d8, but the king on g8 stays safe.',
  'bw-deflect':
    'The check drew the white king away from g5. Your rook could then capture the undefended white rook at g6.',
  'bw-magnet': 'Capturing the first rook brought the king to g8, where the second rook could mate it.',
  'bw-interference':
    'The black king on e7 cut off the rook on c7. Your queen could then take the pawn at g7.',
  'bw-clear': 'The rook left g8 with check. The pawn advanced from g7 and became the queen now on g8.',
  'bw-zwischenzug': 'The bishop checked on c3 and removed the knight guarding the queen on d5.',
  'bw-overload-test':
    'Taking back on d7 would leave the queen unable to stop the other rook’s attack on row 8.',
  'c07-l04': 'The black rook and pawns filled every nearby square, leaving the king trapped on h8.',
  'bw-mate-test': 'Once the first rook was taken on e8, the rook behind it could reach that same square.',
  'c08-l01': 'The knight and bishop joined the action while castling gave the king cover behind three pawns.',
  'c08-l02': 'The bishop escaped to f4 before the pawn on e3 could close its diagonal.',
  'c08-l03': 'Black’s c-pawn left its column, opening a route for a rook toward White’s c-pawn.',
  'c08-l05': 'The bishop could reach f5 before the pawn on e6 closed the path from c8.',
  'bw-qg': 'Moving the pawn off e2 opened the diagonal from f1 to c4, where the bishop recovered the pawn.',
  'bw-deviation': 'The black knight attacked e4 from f6 and later took the pawn there.',
  'bw-plans-test': 'Both the pawn on c5 and the knight on c6 put pressure on d4.',
  'c09-l03': 'Moving the h-pawn early gave the king a safe step to h2 when the rook checked.',
  'bw-sleeping': 'The knight reached c3 and the bishop reached g5, giving two idle pieces useful jobs.',
  'bw-bishop-pair':
    'Moving the pawn off e4 opened a long diagonal from b1 to h7 for the light-squared bishop.',
  'bw-plan-test': 'The king needed h2 as an exit before the rook reached e1, so the pawn on a7 could wait.',
  'c10-l01': 'The king reached b8 just in time to capture the pawn at a7 before it could promote.',
  'c10-l03': 'A player with no legal move draws by stalemate if their king is safe from attack.',
  'c10-l05': 'The rook watched the pawn from a1. After the pawn was taken, the rook recaptured on a7.',
  'bw-queen-box': 'The white king on c6 guards b7, letting the queen give check right beside the black king.',
  'bw-keys': 'The king went ahead to e6, keeping the defender away before the pawn moved to e4.',
  'bw-distant':
    'The pawn needed three turns to promote. The king started on f6 and only reached d7 before promotion.',
  'bw-philidor': 'After the pawn reached e3, its king could no longer hide there from checks from behind.',
  'bw-race-test': 'Going from a2 to a4 in one turn saved a move in the race to promote.',
  'c11-l01': 'Leaving a7 open let Black make one legal move before the queen reached b7 with mate.',
  'c11-l02':
    'Moving the bishop to b8 uncovered a rook check from h1. White blocked with the queen, which the rook took at h4.',
  'c11-l03': 'The queen lured the knight to b8 and cleared the rook’s route from d1 to d8.',
  'bw-opera': 'Morphy kept bringing out pieces with threats that Black had to answer.',
  'bw-calc-test':
    'Both white rooks had been captured. The queen moved from e1 to e8 to give the final check.',
  'bw-time': 'A pawn cannot go backwards, so a risky pawn push deserves extra time before you commit.',
  'bw-rally': 'The rook on e8 delivered mate before Black could use the queen.',
  'bw-loss': 'Save the position where you could still prevent the threat, so you can try a better defence.',
  'bw-repertoire':
    'Knowing that the bishop aims at h7 helps you judge whether d3 still works after a new reply.',
  'bw-club-test':
    'Black could have taken the knight on e5 and broken up the attack instead of taking the queen.',
}

export function lessonFeedback(lesson: Lesson, correct: boolean): string {
  if (correct)
    return (
      (Object.hasOwn(explanations, lesson.id) && explanations[lesson.id]) ||
      lesson.steps.at(-1)?.why ||
      lesson.takeaway
    )
  return (
    (Object.hasOwn(lessonHints, lesson.id) && lessonHints[lesson.id]) ||
    lesson.steps.findLast((s) => !s.auto)?.hint ||
    lesson.takeaway
  )
}
