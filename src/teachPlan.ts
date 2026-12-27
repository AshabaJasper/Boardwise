import { Chess, SQUARES, type Move, type Color, type Square, type PieceSymbol } from 'chess.js'
import { pieceNames, type Lesson } from './academy'
import { illegal } from '../tutor.js'

type Question = {
  prompt: string
  options: { square: string; why: string; correct: boolean }[]
  hint: string
  // Before the answer, show only the subject of this question. Draw a line
  // after success only when it illustrates a real move or attack.
  focus: Square[]
  arrow?: string
}
type Illustration = { from: Square } | Pick<Question, 'focus' | 'arrow'>
export type TeachPlan = {
  idea: string
  task: string
  focus: string[]
  taskFocus: string[]
  arrows: string[]
  choices?: Question
  after: string
  afterArrows: string[]
  afterFocus: string[]
}

const colour = { w: 'White', b: 'Black' }
const opposite = (c: Color) => (c === 'w' ? 'b' : 'w')
const king = (b: Chess, c: Color) => b.findPiece({ type: 'k', color: c })[0]
const dx = (a: string, z: string) => Math.abs(a.charCodeAt(0) - z.charCodeAt(0))
const dy = (a: string, z: string) => Math.abs(+a[1] - +z[1])
const distance = (a: string, z: string) => Math.max(dx(a, z), dy(a, z))
const one = (s: string) => s.match(/^[^.!?]+[.!?]?/)?.[0].trim() || ''
const unique = (a: string[]) => [...new Set(a)]
// Literal addresses in a task or explanation also need a marker, even when
// they're a blocker, a capture victim or a threat rather than a destination.
// The relationships between those squares always come from the position.
const namedSquares = (text: string) => text.match(/[a-h][1-8]\b/g) || []

// The first few questions teach how to read the pieces and board before asking
// the learner to make a move. None of these mini-questions names the destination.
type Opening = [
  idea: string,
  task: string,
  question: string,
  hint: string,
  answers: [Square, string][],
  effect: string,
  illustration: Illustration,
]
const first: Record<string, Opening> = {
  d4d7: [
    'A rook looks like a castle tower and slides straight along a row or column.',
    'Move your rook from d4 to d7.',
    'Which square is one step toward row 8 on the rook’s column?',
    'Keep the letter d and count up one number.',
    [
      ['d5', 'The letter stays d and the number goes up from 4 to 5.'],
      ['e5', 'That changes both the letter and the number, making a diagonal.'],
      ['e4', 'That is one step sideways along row 4.'],
    ],
    'Your rook slid from d4 through empty d5 and d6 to d7, where it now controls row 7.',
    { from: 'd4' },
  ],
  b3f3: [
    'A rook can take an enemy piece by sliding straight onto its square.',
    'Which black piece can your rook take?',
    'Which square is beside the rook on the same row?',
    'Keep the number 3 and change the letter by one.',
    [
      ['c3', 'The rook can slide straight through c3 along row 3.'],
      ['c4', 'From b3 to c4 would be a diagonal step.'],
      ['b4', 'The letter b stays the same, so that is the same column.'],
    ],
    'Your rook crossed row 3 from b3 to f3 and took the black knight by landing on its square.',
    { from: 'b3' },
  ],
  c1h6: [
    'The bishop has a slit in its hat and slides diagonally, from corner to corner.',
    'Take the black pawn with your bishop.',
    'Which square touches c1 at a corner?',
    'A diagonal step changes both the letter and the number by one.',
    [
      ['d2', 'The bishop can slide through d2 without changing square colour.'],
      ['c2', 'That square shares a whole edge with c1, straight ahead.'],
      ['d1', 'That square is beside the bishop on the same row.'],
    ],
    'The bishop travelled diagonally from c1 to h6 and captured the pawn without changing square colour.',
    { from: 'c1' },
  ],
  d1a4: [
    'A queen combines a rook’s straight lines with a bishop’s diagonals.',
    'Move your queen from d1 to a4 to give check.',
    'Which square is diagonally next to d1?',
    'Move one letter across and one row up.',
    [
      ['c2', 'The step from d1 to c2 touches a corner.'],
      ['c1', 'The number stays 1, so that is sideways.'],
      ['d2', 'The letter stays d, so that is straight ahead.'],
    ],
    'The queen moved diagonally from d1 to a4 and now attacks the black king on e8.',
    { from: 'd1' },
  ],
  a4a6: [
    'The queen can change direction when she begins a new turn.',
    'Take the black knight with your queen.',
    'Which square now blocks the queen’s path to the king?',
    'Trace the diagonal from a4 through b5 toward e8.',
    [
      ['c6', 'The black pawn on c6 is between your queen and the king.'],
      ['b5', 'The queen can still see through empty b5.'],
      ['c7', 'The pawn left c7 and stepped onto the diagonal.'],
    ],
    'Your queen moved straight from a4 to a6 and captured the knight.',
    { from: 'a4' },
  ],
  g1f3: [
    'The horse-shaped knight jumps two squares one way and one to the side.',
    'Jump your knight from g1 to f3.',
    'Which of these squares is an L-shaped jump from g1?',
    'Count two rows forward and one column across.',
    [
      ['h3', 'The knight can jump over the pawns and land on h3.'],
      ['g3', 'Two steps forward still need a step to one side.'],
      ['h2', 'That is one step diagonally, and your pawn is there.'],
    ],
    'The knight jumped from g1 to f3 over its own pawns and now watches the centre.',
    { from: 'g1' },
  ],
  e2e4: [
    'A pawn can take two steps on its first move if both squares are empty.',
    'Move your pawn from e2 to e4 in one turn.',
    'Which square is one step in front of the white pawn?',
    'White moves toward the larger row numbers.',
    [
      ['e3', 'The first square ahead is e3, and it is empty.'],
      ['d3', 'This is a diagonal where a pawn could capture.'],
      ['f3', 'This is a diagonal, so the pawn needs something to take there.'],
    ],
    'The white pawn went from e2 through e3 to e4 in one turn and must now walk one step at a time.',
    { from: 'e2' },
  ],
  e4e5: [
    'Your pawn has already used its first turn, so it can only walk one square forward.',
    'Move the white pawn forward one more square.',
    'Which black pawn shares a column with yours?',
    'Follow the letter e toward row 8.',
    [
      ['e6', 'Both pawns are on the e-column and face each other.'],
      ['b6', 'That pawn is across the board on the b-column.'],
      ['f6', 'The f-column is next door and this square is empty.'],
    ],
    'Your pawn advanced from e4 to e5 and now faces the black pawn on e6, so neither can walk forward.',
    { focus: ['e4'] },
  ],
  d4e5: [
    'A pawn walks straight ahead but takes a piece one step diagonally forward.',
    'Which black piece can your pawn take?',
    'Which square blocks the pawn’s straight path?',
    'Look one row ahead on the same column as d4.',
    [
      ['d5', 'The black pawn on d5 blocks the way straight ahead.'],
      ['c5', 'This empty square is diagonally ahead of the pawn.'],
      ['e4', 'That is beside the pawn, on the same row.'],
    ],
    'Your pawn moved diagonally from d4 to e5 and took the knight even though the way ahead was blocked.',
    { focus: ['d4'] },
  ],
  e1d2: [
    'A king may take a single step in any direction if no enemy attacks its landing square.',
    'Move your king one safe step diagonally toward Black.',
    'Which of these squares can the black king reach in one step?',
    'Count one square from c4, including the corners.',
    [
      ['d3', 'The black king can reach d3 diagonally, so your king must stay away.'],
      ['e3', 'That is two columns away from the king on c4.'],
      ['e4', 'A king cannot walk two columns in a single step.'],
    ],
    'Your king stepped from e1 to d2, safely beyond the reach of both the black king and rook.',
    { from: 'c4' },
  ],
  c2f2: [
    'Letters name columns and numbers name rows, even when the board is turned around.',
    'Take one black piece with your rook.',
    'Which square shares a column with the black pawn?',
    'Find the same letter one row closer to row 1.',
    [
      ['f6', 'The pawn on f7 and the empty square f6 share the f-column.'],
      ['e7', 'That keeps the same row, one column away.'],
      ['g7', 'That is alongside the pawn on row 7.'],
    ],
    'Your rook travelled straight from c2 to f2 and took the first black piece along that row.',
    { focus: ['f7'] },
  ],
}

const openings = new Set([
  'c01-l01',
  'c01-l02',
  'c01-l03',
  'c01-l04',
  'c01-l05',
  'c01-l06',
  'c01-l07',
  'c01-l08',
  'bw-board-test',
])

// Ask about the rule the learner is trying out. A pawn attacks both forward
// diagonals, but only the one crossed by the last double push permits this take.
function specialQuestion(id: string, ply: number): Question | undefined {
  if (id === 'c03-l01')
    return question(
      'Which square will the king cross on its way towards the rook on h1?',
      'Start on e1 and go one step towards h1.',
      [
        ['f1', 'The king crosses f1. After castling, the rook will stand there.'],
        ['f2', 'That’s on row 2. The king stays on row 1 when castling.'],
        ['h1', 'The rook starts on h1. The king stops before it gets that far.'],
      ],
      { from: 'e1' },
    )
  if (id === 'c03-l02')
    return question(
      'Which square on row 1 does Black’s rook attack?',
      'Trace the b-column from b8.',
      [
        ['b1', 'Black attacks b1. Only the rook will cross that square, so the king can still castle.'],
        ['a1', 'That’s your rook. Follow the column beside it from b8.'],
        ['d1', 'The king will cross d1 safely. Black’s rook is two columns away.'],
      ],
      { from: 'b8' },
    )
  if (id === 'bw-transit')
    return question(
      'Which square would put the king in danger as it crosses?',
      'Follow the black rook along the f-column.',
      [
        ['f1', 'The rook on f8 attacks f1, so the king cannot cross it. Try the other side.'],
        ['d1', 'The king can cross d1 safely. Check the route towards the other rook.'],
        ['b1', 'The king never reaches b1 when castling. Check the two squares beside the king.'],
      ],
      { from: 'f8' },
    )
  if (id === 'c03-l03')
    return question(
      'Which empty square did the black pawn cross?',
      'Follow the d-column from row 7 to row 5. Stop halfway.',
      [
        ['d6', 'Black crossed d6. Your pawn can land there to capture the pawn beside it.'],
        ['d5', 'Black stopped on d5. Find the empty square it passed on the way.'],
        ['f6', 'Your pawn attacks f6 too, but Black moved along the d-column.'],
      ],
      { from: 'e5' },
    )
  if (id === 'bw-window' && !ply)
    return question(
      'Where could your pawn on d5 land to take the passing pawn now?',
      'Find the empty square between c7 and c5.',
      [
        ['c6', 'You could capture on c6 now. Let’s see what happens if you wait.'],
        ['c5', 'The pawn stopped on c5. For this capture, aim at the square it passed.'],
        ['e6', 'Black moved along the c-column. No pawn passed through e6.'],
      ],
      { from: 'd5' },
    )
  if (id === 'bw-window' && ply === 2)
    return question(
      'Which empty square has just stopped being a capture target?',
      'You moved your f-pawn. Black’s last move was a king step.',
      [
        ['c6', 'It’s too late to capture on c6. Black’s last move was a king step.'],
        ['e6', 'No pawn passed through e6. Remember which column Black’s pawn used.'],
        ['c7', 'Black’s pawn started on c7. Which square did it pass?'],
      ],
      { focus: ['c5'] },
    )
  if (id === 'c03-l04')
    return question(
      'Which pawn is one step from becoming a new piece?',
      'White goes towards row 8 and Black goes towards row 1.',
      [
        ['c7', 'Your pawn on c7 is one step away. Choose its new piece as soon as it arrives.'],
        ['b4', 'The black pawn on b4 still needs three steps to reach row 1.'],
        ['c5', 'That’s your king. Only pawns can turn into a new piece.'],
      ],
    )
  if (id === 'c03-l05' && !ply)
    return question(
      'Besides the king, which black piece could you attack after promotion?',
      'Look for the black queen on row 7.',
      [
        ['d7', 'The queen is on d7. Choose a piece that can threaten her while giving check.'],
        ['h7', 'That’s the black king. Look for the second target on the same row.'],
        ['b1', 'That’s your own rook. Look for a black piece on row 7.'],
      ],
      { focus: ['f7'] },
    )
  if (id === 'c03-l05' && ply === 2)
    return question(
      'Which square did the king leave to escape your knight?',
      'Replay Black’s last move and look at where the king started.',
      [
        ['h7', 'The king left h7. Your knight can now take the other target.'],
        ['g7', 'The king is on g7 now. Which square did it leave?'],
        ['h8', 'The king moved sideways. Stay on row 7.'],
      ],
    )
}

export function specialCorrection(l: Lesson, ply: number, attempt: string): string | undefined {
  const from = attempt.slice(0, 2)
  const to = attempt.slice(2, 4)
  if (l.id === 'c03-l03' && from === 'e5') {
    if (to === 'd5') return 'Your pawn can’t move sideways onto d5. Land on the empty square d6 instead.'
    if (to === 'f6') return 'Black passed on the d-column. Try the other diagonal from e5.'
    if (to === 'e6') return 'Going straight lets Black’s pawn escape. Take it now with a diagonal step.'
  }
  if (l.id === 'bw-window') {
    if (ply === 0 && attempt === 'd5c6')
      return 'That capture works now! To see it expire, try moving your f-pawn instead.'
    if (ply === 2 && attempt === 'd5c6')
      return 'Black’s last move was with the king. The chance to take on c6 has passed. Try a straight step.'
  }
  if (l.id === 'bw-transit' && attempt === 'e1g1')
    return 'The black rook on f8 attacks f1. Your king can’t cross it. Try the other side.'
  if (['c03-l01', 'c03-l02', 'bw-transit'].includes(l.id)) {
    if (from === 'a1' || from === 'h1')
      return 'Start castling with your king. The rook follows automatically.'
    if (from === 'e1' && ['d1', 'f1'].includes(to))
      return 'Castling takes the king two squares towards a rook along a safe route.'
  }
  if (l.id === 'c03-l04' && /^c7c8[rbn]$/.test(attempt))
    return 'That promotion is legal. Choose the queen this time to see how far she reaches.'
  if (l.id === 'c03-l05' && !ply && /^f7f8[qrb]$/.test(attempt))
    return 'From f8, both targets are an L-shaped jump away. Which piece can jump like that?'
}

const rule: Record<PieceSymbol, string> = {
  r: 'Follow a clear row or column from the rook.',
  b: 'Follow a clear diagonal from the bishop.',
  n: 'Count two squares in one direction and one to the side.',
  k: 'Look one step away, including the corners.',
  p: 'Pawns attack one step diagonally forward.',
  q: 'A queen reaches along clear rows, columns and diagonals.',
}
const lessons: Record<string, string> = {
  'c02-l01': 'A check means your king is under attack and you must make it safe now.',
  'c02-l02': 'A piece can shield the king by getting between it and a checking rook.',
  'c02-l03': 'A knight’s check jumps over a shield, so look for another way to stop it.',
  'c02-l04': 'A king can be trapped by its own pawns when a rook attacks across the last row.',
  'c02-l05': 'A player who has no legal move and is outside check draws by stalemate.',
  'c02-l06': 'A queen beside the enemy king needs a friend to stop the king from taking her.',
  'bw-two-checks': 'Two pieces are checking at once, so your king must escape both attacks.',
  'bw-safety-test': 'A checking rook attacks along its entire clear row and column.',
  'c03-l01': 'To castle, your king and rook must still be unmoved and the path between them clear.',
  'c03-l02': 'Your king must start, cross and land on safe squares when castling.',
  'c03-l03': 'Black just moved from d7 to d5, so your pawn on e5 has one turn to take it in passing.',
  'c03-l04': 'A pawn reaching the last row becomes a queen, rook, bishop or knight immediately.',
  'c03-l05': 'The most useful new piece may be the one that can attack two targets at once.',
  'bw-transit': 'Your king may never castle out of, through or into check.',
  'bw-window': 'Black just moved from c7 to c5 beside your pawn on d5.',
  'bw-promote-test': 'Reaching the far edge lets a pawn become a different piece.',
  'c04-l01': 'In the short name of a move, an x means a piece was captured.',
  'c04-l02': 'A rook is usually worth about five pawns and a knight about three.',
  'c04-l03': 'Before taking a piece, look for an enemy that could take you back.',
  'c04-l04': 'A small pawn can guard a much more valuable piece.',
  'c04-l05': 'A third visit to the same position with the same side to move can allow a draw claim.',
  'bw-disambiguation':
    'When two knights could go to the same square, an extra letter can tell you which one moves.',
  'bw-draw-clock': 'The count toward a 50-move draw restarts after any capture or pawn move.',
  'bw-dead-test': 'A position is dead if neither player could ever deliver mate, even with help.',
  'c05-l01': 'Bringing out a piece with a threat gives the opponent less time to make trouble.',
  'c05-l02': 'White’s f-pawn has left a gap on a diagonal toward the king.',
  'c05-l03': 'The open diagonal near your king may soon need a shield.',
  'c05-l04': 'Two pieces attacking a pawn near the king can create a quick mating threat.',
  'c05-l05': 'When the enemy queen comes out early, defend the target while bringing your pieces into play.',
  'c05-l06': 'Sometimes a queen is bait for a short attack on the king.',
  'bw-decline-legal': 'Before accepting a gift, check what your opponent could force next.',
  'bw-fool-white': 'This example shows how two careless pawn pushes can expose the king.',
  'bw-scholar-black': 'An attack on the enemy queen can be too slow when your own king is in danger.',
  'bw-legal-black': 'Winning a queen means little if your opponent has a way to give mate.',
  'bw-opening-test': 'A useful opening move can bring a piece out and protect a pawn at once.',
  'c06-l01': 'A fork attacks two pieces at once and a check makes one threat urgent.',
  'c06-l02': 'An advancing pawn can attack both forward corners at the same time.',
  'c06-l03': 'A defender pinned to its king cannot move if that would expose the king.',
  'c06-l04': 'A skewer makes a valuable piece move away and reveals the target behind it.',
  'c06-l05': 'A knight can start its own attack while uncovering a rook behind it.',
  'c06-l06': 'An enemy piece may become easy to take once its guard is gone.',
  'bw-relative': 'A piece shielding its queen can legally move, but that may cost the queen.',
  'bw-deflect': 'A check can pull a king away from something it protects.',
  'bw-magnet': 'Offering a piece can draw the king onto a dangerous square.',
  'bw-interference': 'A defender can lose sight of a target when another piece steps between them.',
  'bw-clear': 'Sometimes the most useful part of a move is the square it leaves empty.',
  'bw-zwischenzug': 'A check can give you time to remove a guard before an exchange.',
  'bw-overload-test': 'A piece with two jobs may have to abandon one of them.',
  'c07-l01': 'A row of friendly pawns can keep a king from running away.',
  'c07-l02': 'One rook cuts off a row while the other pushes the king toward the edge.',
  'c07-l03': 'A knight can protect a checking rook and cover an escape at the same time.',
  'c07-l04': 'A king surrounded by its own pieces can be helpless against a knight.',
  'c07-l05': 'A knight near the corner can close two exits while a rook delivers the check.',
  'bw-mate-test': 'When two rooks share a column, the second can follow the first.',
  'c08-l01': 'The Italian opening brings a knight and bishop toward the centre before castling.',
  'c08-l02': 'In the London opening, let the bishop out before the pawns close its path.',
  'c08-l03': 'The Sicilian challenges the centre with a pawn from the side.',
  'c08-l04': 'A solid centre buys time to bring pieces out and get your king safe.',
  'c08-l05': 'The Caro-Kann supports a central pawn push before bringing the bishop out.',
  'bw-qg': 'A pawn offered in the opening can help your pieces find better squares.',
  'bw-deviation': 'Black has attacked a pawn of yours instead of defending the one you attacked.',
  'bw-plans-test': 'A pawn beside the centre can challenge an opponent’s central support.',
  'c09-l01': 'A knight is hard to chase away when enemy pawns have already passed its square.',
  'c09-l02': 'A column without pawns can give a rook a route into the enemy camp.',
  'c09-l03': 'A quiet pawn move can give your king an escape before the check arrives.',
  'c09-l04': 'A pawn exchange can open a long line for a waiting rook.',
  'c09-l05': 'Trading queens may let a distant pawn win the race to the last row.',
  'bw-sleeping': 'A piece still sitting at home may need your attention most.',
  'bw-bishop-pair': 'Two bishops need clear diagonals to make the most of their different square colours.',
  'bw-plan-test': 'Before taking a free pawn, imagine the most dangerous check your opponent could give.',
  'c10-l01': 'A king can catch a running pawn by cutting across the board diagonally.',
  'c10-l02': 'A king ahead of its pawn can push the defending king aside.',
  'c10-l03': 'A defending king directly in front of a pawn can sometimes hold a draw.',
  'c10-l04': 'A rook can take away a whole column while its king closes the remaining exits.',
  'c10-l05': 'A rook behind a pawn keeps guarding it as it advances.',
  'c10-l06': 'An unexpected promotion can save a draw against a queen.',
  'bw-queen-box': 'A queen can shrink the enemy king’s space while your own king protects her.',
  'bw-keys': 'A king that gets far enough ahead can clear a path for its pawn.',
  'bw-distant': 'Count the steps to promotion and compare them with the enemy king’s route.',
  'bw-lucena': 'A rook can build a shield against checks while the king clears the pawn’s path.',
  'bw-philidor': 'Keeping the enemy king away from your third row buys time to defend.',
  'bw-race-test': 'Every turn matters when both sides have a pawn racing for the last row.',
  'c11-l01': 'Leave the enemy king one legal move until you are ready to give mate.',
  'c11-l02': 'A reply that blocks a check can also give a check of its own.',
  'c11-l03': 'Opening a route for a rook may be worth more than keeping extra pieces.',
  'c11-l04': 'Even a player who starts in check may be able to turn the attack around.',
  'bw-opera': 'In this game Morphy brings out one piece after another with fresh threats.',
  'bw-simple': 'An urgent attack can have a simple answer even on a crowded board.',
  'bw-calc-test': 'Keep track of the next piece in line as each attacker leaves the board.',
  'bw-time': 'Save thinking time for hard decisions by recognising familiar safe plans.',
  'bw-rally': 'After a setback, look for checks before assuming the game is lost.',
  'bw-loss': 'Replay the moment when a threat could still be prevented.',
  'bw-repertoire': 'An opening is easier to remember when you understand the job of each move.',
  'bw-club-test': 'Open a path for your bishop before trying a sacrifice later in the game.',
}

// The first "How it works" view of a challenge must illustrate the idea
// without marking the required piece or any accepted destination.
const challengeFocus: Record<string, Square[]> = {
  'bw-board-test': ['f7'],
  'bw-safety-test': ['h4'],
  'bw-promote-test': ['a8', 'h8'],
  'bw-dead-test': ['b1'],
  'bw-opening-test': ['e5'],
  'bw-overload-test': ['d8'],
  'bw-mate-test': ['e1'],
  'bw-plans-test': ['d4'],
  'bw-plan-test': ['a7', 'e8'],
  'bw-race-test': ['h7'],
  'bw-calc-test': ['e2', 'e1'],
  'bw-club-test': ['f1'],
}

function question(
  prompt: string,
  hint: string,
  answers: [Square, string][],
  illustration: Illustration = { focus: [] },
): Question {
  const options = answers.map(([square, why], i) => ({ square, why, correct: i === 0 }))
  const guide: Pick<Question, 'focus' | 'arrow'> =
    'from' in illustration
      ? { focus: [illustration.from], arrow: illustration.from + answers[0][0] }
      : illustration
  return { prompt, hint, ...guide, options: options.sort((a, z) => a.square.localeCompare(z.square)) }
}
function describe(b: Chess, s: Square) {
  const p = b.get(s)
  return p ? colour[p.color] + '’s ' + pieceNames[p.type] : 'an empty square'
}
function spot(b: Chess, target: Square, avoid: Set<string>, checking = false): Question {
  const unit = b.get(target)!
  const attackedKing = checking && !avoid.has(king(b, b.turn())) ? king(b, b.turn()) : undefined
  const others = SQUARES.filter((s) => {
    const u = b.get(s)
    return (
      s !== target &&
      s !== attackedKing &&
      !avoid.has(s) &&
      (!u || u.type !== unit.type || u.color !== unit.color)
    )
  }).sort((a, z) => Number(!!b.get(z)) - Number(!!b.get(a)) || distance(target, a) - distance(target, z))
  const label = describe(b, target)
  const answer: [Square, string] = [
    target,
    label + ' is on ' + target + (checking ? ' and attacks your king.' : '.'),
  ]
  const wrong = others
    .slice(0, 2)
    .map((s): [Square, string] => [
      s,
      b.get(s)
        ? 'That is ' + describe(b, s) + ' on ' + s + '.'
        : s + ' is empty, so look at the occupied squares nearby.',
    ])
  return question(
    'Which of these squares holds ' + label + (checking ? ' that gives check?' : '?'),
    checking
      ? 'Trace the attack back from your king.'
      : 'Check the piece’s shape and colour, then read the column and row.',
    [answer, ...wrong],
    attackedKing ? { focus: [attackedKing], arrow: target + attackedKing } : undefined,
  )
}

// Judge reach with the rules library. On a wrong answer identify the blocked
// path or the exact movement rule that the learner should reconsider.
function reach(b: Chess, from: Square, avoid: Set<string>): Question | undefined {
  const p = b.get(from)!
  const squares = SQUARES.filter((s) => s !== from && !avoid.has(s) && b.get(s)?.color !== p.color)
  const attacks = (s: Square) => b.attackers(s, p.color).includes(from)
  // A king can attack an unsafe square and a pinned piece can still attack.
  // Avoid illustrating either as a possible move for the learner. Pawns are
  // asked about their diagonals explicitly, including empty squares.
  const legal =
    p.color === b.turn() && p.type !== 'p'
      ? new Set(b.moves({ square: from, verbose: true }).map((m) => m.to))
      : undefined
  const target = squares
    .filter((s) => attacks(s) && (!legal || legal.has(s)))
    .sort((a, z) => Number(!!b.get(z)) - Number(!!b.get(a)) || distance(a, from) - distance(z, from))[0]
  if (!target) return
  const wrong = squares
    .filter((s) => !attacks(s))
    .sort((a, z) => distance(a, target) - distance(z, target))
    .slice(0, 2)
  if (wrong.length !== 2) return
  const type = pieceNames[p.type]
  function correction(s: Square) {
    const x = dx(s, from),
      y = dy(s, from)
    if ('rbq'.includes(p.type) && ((p.type !== 'r' && x === y) || (p.type !== 'b' && (!x || !y)))) {
      const n = distance(from, s)
      const block = SQUARES.filter(
        (a) =>
          a !== from &&
          a !== s &&
          b.get(a) &&
          distance(a, s) + distance(from, a) === n &&
          dx(from, a) * y === dy(from, a) * x,
      ).sort((a, z) => distance(from, a) - distance(from, z))[0]
      if (block)
        return (
          'The ' +
          pieceNames[b.get(block)!.type] +
          (avoid.has(block) ? '' : ' on ' + block) +
          ' blocks the path to ' +
          s +
          '.'
        )
    }
    if (p.type === 'p')
      return (
        'From ' +
        from +
        ' this pawn attacks diagonally toward row ' +
        (+from[1] + (p.color === 'w' ? 1 : -1)) +
        '.'
      )
    if (p.type === 'n')
      return 'That changes the column by ' + x + ' and the row by ' + y + ' instead of a jump of two and one.'
    if (p.type === 'k') return s + ' is more than one step from the king.'
    return 'From ' + from + ' to ' + s + ' would take the ' + type + ' off its line.'
  }
  const answer =
    'The ' +
    type +
    ' on ' +
    from +
    ' attacks ' +
    target +
    '.' +
    (p.type === 'p' && !b.get(target) && b.fen().split(' ')[3] !== target
      ? ' An empty diagonal usually isn’t a legal move.'
      : '')
  return question(
    'Which of these squares does the ' + type + ' on ' + from + ' attack?',
    rule[p.type],
    [
      [target, answer],
      [wrong[0], correction(wrong[0])],
      [wrong[1], correction(wrong[1])],
    ],
    { from },
  )
}
function notice(b: Chess, avoid: Set<string>, preferred: Square, test: boolean) {
  const us = b.turn(),
    them = opposite(us)
  const checkers = b.attackers(king(b, us), them)
  const checker = checkers.find((s) => !avoid.has(s))
  if (checker) return spot(b, checker, avoid, true)
  if (checkers.length && !avoid.has(preferred)) return spot(b, preferred, avoid)
  const army = SQUARES.filter((s) => b.get(s) && !avoid.has(s))
  const priority = (s: Square) => {
    const pc = b.get(s)!
    if (!test && s === preferred) return 6
    if (pc.color === them && pc.type !== 'k') return 4
    return pc.type === 'k' ? 1 : 2
  }
  army.sort((a, z) => priority(z) - priority(a))
  for (const sq of army) {
    const q = reach(b, sq, avoid)
    if (q) return q
  }
  return spot(b, army[0], avoid)
}

function predict(b: Chess, move: Move): Question {
  const { from, to, piece, color } = move
  const label = colour[color] + '’s ' + pieceNames[piece]
  const legal = new Set(b.moves({ square: from, verbose: true }).map((m) => m.to))
  const rank = (s: Square) =>
    (distance(s, from) === distance(to, from) ? 4 : 0) +
    (b.get(s)?.color === color ? -3 : 0) -
    distance(s, to)
  const candidates = SQUARES.filter((s) => s !== from && !legal.has(s) && b.get(s)?.type !== 'k').sort(
    (a, z) => rank(z) - rank(a),
  )
  const answers: [Square, string][] = [
    [to, 'In this example the ' + pieceNames[piece] + ' goes from ' + from + ' to ' + to + '.'],
  ]
  for (const s of candidates.slice(0, 2)) {
    const feedback = one(illegal(b.fen(), from, s))
      .replace(/^Your own /, colour[color] + '’s ')
      .replace(/\b[Yy]our king\b/, colour[color] + '’s king')
    answers.push([s, feedback.includes('highlighted') ? rule[piece] : feedback])
  }
  const hint =
    move.isKingsideCastle() || move.isQueensideCastle()
      ? 'A king can travel two squares when it castles along a safe route.'
      : b.isCheck()
        ? 'The move must also get the king out of check.'
        : piece === 'p' && !move.captured
          ? move.isBigPawn()
            ? 'A pawn can advance two squares straight ahead on its first move if both are empty.'
            : 'A pawn can advance one square straight ahead if it is empty.'
          : rule[piece]
  return question('Where could ' + label + ' on ' + from + ' go in reply?', hint, answers, { from })
}

function effect(b: Chess, m: Move, opening: boolean) {
  const { from, to, piece, color, captured, promotion } = m
  const path = from + to
  const afterArrows = [path]
  const afterFocus: string[] = [from, to]
  const own = king(b, color),
    enemy = king(b, b.turn())
  const checkers = b.attackers(enemy, color)
  const kingCheck = b.isCheckmate()
    ? 'gives checkmate'
    : checkers.length > 1
      ? 'gives double check'
      : 'gives check'
  const travel = colour[color] + '’s ' + pieceNames[piece] + ' moved from ' + from + ' to ' + to
  let after = ''
  if (checkers.length) {
    afterFocus.push(enemy, ...checkers)
    for (const s of checkers) afterArrows.push(s + enemy)
  }
  if (opening && first[path]) after = first[path][5]
  else if (m.isKingsideCastle() || m.isQueensideCastle()) {
    const r = from[1],
      a = (m.isKingsideCastle() ? 'h' : 'a') + r,
      z = (m.isKingsideCastle() ? 'f' : 'd') + r
    afterArrows.push(a + z)
    afterFocus.push(a, z)
    after =
      colour[color] +
      ' castled, moving the king from ' +
      from +
      ' to ' +
      to +
      ' and the rook from ' +
      a +
      ' to ' +
      z +
      '.'
  } else if (promotion)
    after =
      travel + ' and became a ' + pieceNames[promotion] + (checkers.length ? ' that ' + kingCheck : '') + '.'
  else if (m.isEnPassant()) {
    const gone = to[0] + from[1]
    afterFocus.push(gone)
    after = travel + ' and took the passing pawn on ' + gone + '.'
  } else if (b.isStalemate())
    after = travel + ', leaving the other side with no move and no check, a draw by stalemate.'
  else if (b.isInsufficientMaterial())
    after =
      travel +
      (captured ? ', taking the ' + pieceNames[captured] + ' and leaving' : ', leaving') +
      ' too few pieces for mate.'
  else if (b.isThreefoldRepetition())
    after = travel + ', bringing back the same position for a third time so a draw can be claimed.'
  else if (b.isDrawByFiftyMoves())
    after = travel + ' and the count reached 50 moves each without a capture or pawn move.'
  else if (checkers.length) {
    if (!checkers.includes(to))
      after =
        travel +
        ' and uncovered the ' +
        pieceNames[b.get(checkers[0])!.type] +
        ' on ' +
        checkers[0] +
        ' which ' +
        kingCheck +
        '.'
    else
      after =
        travel +
        (captured ? ', taking the ' + pieceNames[captured] : '') +
        ' and now ' +
        kingCheck +
        ' on ' +
        enemy +
        '.'
  } else if (captured) after = travel + ' and took the ' + pieceNames[captured] + '.'
  else if (new Chess(m.before).isCheck())
    after =
      travel + (piece === 'k' ? ' to escape the check.' : ' and shielded the king on ' + own + ' from check.')
  else {
    const all = b
      .board()
      .flat()
      .filter((u) => u && u.type !== 'k' && b.attackers(u.square, color).includes(to))
    const attacked = all.find((u) => u && u.color !== color)
    const protectedPiece =
      all.find((u) => u && u.color === color && b.isAttacked(u.square, b.turn())) ||
      all.find((u) => u && u.color === color)
    const nearby = SQUARES.find((s) => distance(s, enemy) === 1 && b.attackers(s, color).includes(to))
    if (attacked)
      after = travel + ' and now attacks the ' + pieceNames[attacked.type] + ' on ' + attacked.square + '.'
    else if (protectedPiece)
      after =
        travel +
        ' and now guards the ' +
        pieceNames[protectedPiece.type] +
        ' on ' +
        protectedPiece.square +
        '.'
    else if (nearby) after = travel + ' and now covers ' + nearby + ' beside the enemy king.'
    else if (piece === 'p') {
      const targets = SQUARES.filter((s) => b.attackers(s, color).includes(to))
      after = travel + ' and now watches ' + targets.join(' and ') + '.'
    } else if (piece === 'k') {
      const gap = distance(from, enemy) - distance(to, enemy)
      after =
        travel +
        (gap > 0
          ? ', closing the gap between the kings.'
          : gap < 0
            ? ', putting more space between the kings.'
            : ' and now guards the squares next to it.')
    } else if (piece === 'r')
      after = travel + ' and now looks along row ' + to[1] + ' and column ' + to[0] + '.'
    else {
      const targets = SQUARES.filter((s) => b.attackers(s, color).includes(to)).sort(
        (a, z) => distance(a, 'e4') - distance(z, 'e4'),
      )
      after = travel + ' and now covers ' + targets.slice(0, 2).join(' and ') + '.'
    }
  }
  return { after, afterArrows, afterFocus: unique(afterFocus) }
}

const operaFinish = [
  'Bring out your last knight to attack d5 and guard e4.',
  'Move the bishop from c1 to line up the knight on f6 with its queen.',
  'Offer your knight to draw the pawn off c6.',
  'Take back with the bishop and give check.',
  'Castle on the side that puts a rook opposite the knight on d7.',
  'Give up a rook to remove the knight shielding Black’s king.',
  'Bring the other rook to the same column.',
  'Leave your queen under attack and give check with the bishop on b5.',
  'Offer your queen with check to draw the knight away from the d-column.',
  'Give mate with the last rook.',
]
const tasks: Record<string, string[]> = {
  'c02-l04': ['Check the king with your rook and leave it no way out.'],
  'c02-l05': ['Slide the queen to c7 and count Black’s legal moves.'],
  'c03-l01': ['Move your king two squares towards the rook on h1.'],
  'c03-l02': ['Move your king two squares towards the rook on a1.'],
  'c03-l03': ['Move your pawn from e5 to d6. The black pawn on d5 disappears.'],
  'c03-l04': ['Move the pawn to row 8 and choose a queen.'],
  'bw-transit': ['Castle on the side where the king can cross safely.'],
  'c03-l05': [
    'Push the f7 pawn to the last row. Choose a piece that attacks both king and queen.',
    'Take the queen with your new piece.',
  ],
  'c04-l01': [
    'Play Bxc6 by taking the knight with your bishop.',
    'Play O-O by castling toward the rook on h1.',
  ],
  'c04-l04': [
    'Defend your knight with a pawn. Keep the knight in the centre.',
    'Take the bishop back with the pawn you just moved.',
  ],
  'c04-l05': [
    'Move your queen to f6 with check.',
    'Keep your queen in the same column. Check the king on row 5.',
    'Return the queen to the first checking square.',
    'Repeat your second check.',
    'Give the first check one more time.',
  ],
  'bw-disambiguation': ['Read Nbd2 and bring the correct knight to d2.'],
  'c05-l01': [
    'Move the pawn in front of your king two squares.',
    'Bring out a knight that attacks e5.',
    'Aim your bishop at the pawn on f7.',
    'Castle to tuck your king behind the pawns.',
  ],
  'c05-l03': [
    'Push the pawn in front of your king two squares. Save the g-pawn to block a check.',
    'Block the check and attack the queen with one pawn move.',
  ],
  'c05-l04': [
    'Open paths for your queen and bishop with a two-square pawn move.',
    'Bring your queen to h5.',
    'Aim your bishop at f7 so two pieces attack it.',
    'Give checkmate before the knight can take your queen.',
  ],
  'c06-l02': ['Push a pawn to attack the knight and bishop at once.', 'Take the target that stayed behind.'],
  'c06-l03': ['Take the rook with your queen and check whether the black knight can move.'],
  'bw-magnet': ['Give up a rook with check.', 'Give mate with your other rook.'],
  'bw-clear': [
    'Move your rook out of the pawn’s way with check.',
    'Push the pawn into the square your rook left. Choose a queen.',
  ],
  'c07-l02': [
    'Check along row 6 while the rook on a5 guards row 5.',
    'Use the rook on a5 to give the next check.',
    'Finish with the rook farther from row 8.',
  ],
  'c08-l02': [
    'Push the pawn in front of your queen two squares.',
    'Slide the bishop from c1 just one square past e3.',
    'Support d4 and open a path for your other bishop.',
    'Use the c-pawn to complete a triangle around d4.',
    'Bring out a knight that guards d4 and helps you prepare to castle.',
  ],
  'c08-l05': [
    'Move the c-pawn one square to support a push to d5.',
    'Attack the e4 pawn with your d-pawn.',
    'Bring out the bishop from c8 so it controls e4.',
    'Move the e-pawn one square to free your other bishop.',
  ],
  'bw-deviation': [
    'Take the undefended e-pawn with your knight.',
    'Return that knight to the square it came from.',
    'Push your queen’s pawn two squares to take the centre.',
  ],
  'c09-l03': ['Move the h-pawn one square to free h2 for your king.', 'Escape to the square you made.'],
  'c09-l04': [
    'Use your c-pawn to attack the pawn on d5.',
    'Take the rook at the far end of the open column.',
  ],
  'c09-l05': [
    'Trade queens with check to reach a pawn ending.',
    'Advance your pawn in column a.',
    'Push that pawn to one step from promotion.',
    'Push the pawn to the last row. Choose a queen to give check.',
  ],
  'bw-sleeping': [
    'Bring out the knight on b1 to attack d5.',
    'Pin a knight to the queen with your last bishop.',
  ],
  'c10-l06': [
    'Push the c7 pawn to the last row. Choose a piece that attacks both king and queen.',
    'Take the queen to secure a draw.',
  ],
  'bw-distant': [
    'Start the race with the pawn farthest from Black’s king.',
    'Advance the same pawn one more square.',
    'Push the pawn to the last row and choose a queen.',
  ],
  'c11-l03': operaFinish,
  'bw-opera': [
    'Push the pawn in front of your king two squares.',
    'Bring out a knight that attacks e5.',
    'Push your queen’s pawn two squares to attack e5.',
    'Trade the central pawns by taking on e5.',
    'Take the bishop back with your queen.',
    'Bring out a bishop and aim it at f7.',
    'Attack b7 with your queen and support the bishop on c4.',
    ...operaFinish,
  ],
  'bw-safety-test': ['Move your king to safety on row 2.'],
  'bw-two-checks': ['Find a king move that escapes both attacks.'],
  'bw-window': [
    'Let the chance pass. Move the pawn on f2 one step.',
    'The capture has expired. Move your pawn on d5 straight ahead.',
  ],
  'bw-promote-test': ['Move the pawn to the last row and choose any of the four new pieces.'],
  'bw-board-test': ['Take one black piece with your rook.'],
  'bw-dead-test': ['Take the checking piece.'],
  'bw-opening-test': ['Bring out a knight to give the central pawn another guard.'],
  'bw-overload-test': ['Take the enemy rook.'],
  'bw-mate-test': ['Start with a rook check.', 'Find mate with the second rook.'],
  'bw-plans-test': [
    'Challenge White’s centre with a pawn from the side.',
    'Bring out a second attacker against the same pawn.',
  ],
  'bw-plan-test': [
    'Push your pawn on the edge one square to give your king an escape.',
    'Step out of check using the space you made.',
  ],
  'bw-race-test': [
    'Find the fastest start for your pawn.',
    'Keep your pawn ahead in the race.',
    'Push your pawn again.',
    'Get within one step of promotion.',
    'Promote to the strongest piece.',
  ],
  'bw-calc-test': [
    'Begin the attack on the last row.',
    'Keep checking with your next attacker.',
    'Finish with the last attacker in line.',
  ],
  'bw-repertoire': ['Trade pawns in the centre.', 'Bring out the bishop that can aim at h7.'],
  'bw-club-test': [
    'Push your king’s pawn two squares.',
    'Bring out a knight to attack the central pawn.',
    'Aim a bishop at the pawn guarded only by Black’s king.',
    'Bring out your other knight to defend your central pawn.',
    'Try the central knight capture from this game.',
    'Give a check with your bishop.',
    'Find mate with your other knight.',
  ],
  'c10-l01': [
    'Move your king one column toward the pawn, staying on the same row.',
    'Cut diagonally toward the pawn’s last square.',
    'Reach the last row beside the promotion square.',
    'Catch the unguarded pawn.',
  ],
  'c10-l03': [
    'Face the white king with one square between the kings.',
    'Mirror the white king’s move.',
    'Stand in front of the pawn again.',
    'Step back onto the square where the pawn wants to promote.',
    'Face the white king again.',
    'Block the pawn’s final step again.',
  ],
  'c11-l01': [
    'Put the queen on the b-column on row 1, leaving just one reply.',
    'Give mate with your queen beside the king.',
  ],
}

function ideaFor(l: Lesson, b: Chess, m: Move, i: number, auto: boolean) {
  if (auto) {
    if (m.lan === 'c7c6' && l.id === 'c01-l04')
      return 'The queen is checking the king, but a pawn might get in the way.'
    if (m.lan === 'b7b6' && l.id === 'c01-l06') return 'Black’s pawns walk toward smaller row numbers.'
    if (b.isCheck()) return colour[m.color] + ' must get out of check before doing anything else.'
    if (m.captured)
      return 'Look for a piece that ' + colour[m.color] + '’s ' + pieceNames[m.piece] + ' could take.'
    if (m.san.endsWith('+') || m.san.endsWith('#'))
      return 'Look for a check that would force an immediate response.'
    if (m.isKingsideCastle() || m.isQueensideCastle())
      return 'Moving the king and rook together could give the king shelter.'
    if (m.piece === 'p')
      return 'Imagine how a pawn push could change which squares ' + colour[m.color] + ' controls.'
    if (m.piece === 'k') return 'Picture a safe step for the king before you see the reply.'
    return (
      'Trace the paths open to ' +
      colour[m.color] +
      '’s ' +
      pieceNames[m.piece] +
      ' before watching the reply.'
    )
  }
  if (!i) return Object.hasOwn(lessons, l.id) ? lessons[l.id] : one(l.intro)
  if (b.isCheck()) return 'Your king is under attack, so a safe reply comes before any other plan.'
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return 'Castling can shelter the king and bring a rook toward the centre in one turn.'
  if (m.promotion) return 'On its last step a pawn can become a queen, rook, bishop or knight.'
  if (m.san.endsWith('#')) return 'For mate, every escape, capture and possible block must fail.'
  if (m.captured) return 'Before taking a piece, check who could take yours in return.'
  if (m.san.endsWith('+')) return 'A check can buy time because the other side must answer it immediately.'
  if (m.piece === 'p') return 'Every pawn step changes which squares it watches diagonally.'
  if (m.piece === 'k') return 'Count the squares both kings control before taking another step.'
  return Object.hasOwn(lessons, l.id) ? lessons[l.id] : one(l.intro)
}

export function teachPlan(l: Lesson, moves: string[]): TeachPlan {
  const b = new Chess(l.fen)
  let prev: Move | undefined
  for (const u of moves) prev = b.move(u)
  const i = moves.length,
    step = l.steps[i],
    opening = openings.has(l.id)
  const prior = prev ? effect(b, prev, opening) : { after: '', afterFocus: [], afterArrows: [] }
  if (l.id === 'bw-window' && prev) {
    if (i === 1) prior.after = 'Moving from f2 to f3 let the chance to capture on c6 expire.'
    if (i === 2)
      prior.after =
        'Black’s last move was a king step from h8 to h7, so the double pawn move no longer counts.'
    if (i === 3)
      prior.after = 'Your pawn went straight from d5 to d6 because the chance to capture on c6 had passed.'
  }
  prior.afterFocus = unique([...prior.afterFocus, ...namedSquares(prior.after)])
  if (!step)
    return {
      idea: one(l.takeaway),
      task: 'What made that move work?',
      focus: [],
      taskFocus: [],
      arrows: [],
      ...prior,
    }
  const m = new Chess(b.fen()).move(step.move)
  const intro = opening ? first[m.from + m.to] : undefined
  const special = !step.auto && specialQuestion(l.id, i)
  const exclude = new Set<string>([m.to, ...(step.any || []).map((u) => u.slice(2, 4))])
  if (l.test) exclude.add(m.from)
  const k = king(b, b.turn())
  const checking = b.attackers(k, opposite(b.turn())).filter((s) => !exclude.has(s) && !exclude.has(k))
  const arrows = checking.map((s) => s + k)
  const choices = intro
    ? question(intro[2], intro[3], intro[4], intro[6])
    : step.auto
      ? predict(b, m)
      : special || notice(b, exclude, m.from, !!l.test)
  const turn = l.steps.slice(0, i).filter((s) => !s.auto).length
  const idea = intro?.[0] || ideaFor(l, b, m, i, step.auto)
  const named = namedSquares(idea)
  const subject = named.length
    ? named
    : !i && l.test && Object.hasOwn(challengeFocus, l.id)
      ? challengeFocus[l.id]
      : l.test
        ? [k, king(b, opposite(b.turn()))]
        : [m.from]
  const focus = unique([...subject, ...(b.isCheck() ? [k] : [])]).filter((s) => !exclude.has(s))
  const task =
    intro?.[1] ||
    (step.auto ? 'Predict a reply for ' + colour[b.turn()] + '.' : tasks[l.id]?.[turn] || step.prompt)
  const taskFocus = unique([
    ...(!l.test ? [m.from] : []),
    ...(checking.length ? [k] : []),
    ...namedSquares(task),
  ]).filter((sq) => !m.isEnPassant() || sq !== m.to[0] + m.from[1])
  return { idea, task, focus, taskFocus, arrows, choices, ...prior }
}
