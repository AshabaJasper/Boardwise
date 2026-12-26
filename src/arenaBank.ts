import { Chess, SQUARES, type Square, type Color, type Move } from 'chess.js'
import { hintCue, positionCue, practiceCue, retryCue, type PracticeCue } from './practiceCues'
import { references } from './lessonCues'
import extra from '../content/challenges.json'
import { puzzleById, pieceNames, replay, type Puzzle } from './academy'

export type Kind = 'trap' | 'forced' | 'survive' | 'capture' | 'net' | 'combo' | 'personal'
type Situation = {
  focus: Square[]
  arrows: string[]
  title: string
  question: string
  goal: string
  why: string
  hint: string
  options: [Square, Square, Square]
  answer: Square
  notes: string[]
}
export type Card = { id: string; kind: Kind; fen: string; setup: string[]; line: string[]; scene?: Situation }
type Scenario = Situation & { fen: string; last: string; move: string }

// Each miniature begins one half-move before the task so the learner can replay
// the opponent's idea. The answer is a particular assignment, not a claim of best play.
export const traps: Scenario[] = [
  {
    title: 'The four-move trap',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3',
    last: 'd1h5',
    move: 'g7g6',
    question: 'Which pawn is the queen attacking together with the bishop?',
    focus: ['h5', 'c4'],
    arrows: ['h5f7', 'c4f7'],
    options: ['h7', 'f7', 'e5'],
    answer: 'f7',
    notes: [
      'The queen sees h7. The bishop on c4 points elsewhere.',
      'Both attack f7. If you ignore the threat, the queen can take it with mate.',
      'The queen sees e5. The bishop on c4 looks along a different line.',
    ],
    goal: 'Block the queen’s path to f7 with a pawn that also attacks her.',
    hint: 'Follow the queen’s diagonal from h5 to f7. What lies between?',
    why: 'Your pawn on g6 blocks the attack on f7 and threatens the queen on h5.',
  },
  {
    title: 'Two targets, one knight',
    fen: '6k1/8/8/8/5n2/8/8/2Q1R1K1 b - - 0 1',
    last: 'f4e2',
    move: 'e1e2',
    question: 'The knight checks your king. Which other piece does it attack?',
    focus: ['e2', 'g1'],
    arrows: ['e2g1', 'e2c1'],
    options: ['e1', 'g1', 'c1'],
    answer: 'c1',
    notes: [
      'Your rook is just one step away. Knights need an L-shaped jump.',
      'That is your king. Look for the second target.',
      'Your queen is also attacked. One knight attacking two pieces is a fork.',
    ],
    goal: 'Use your rook to remove both threats.',
    hint: 'A knight’s jump cannot be blocked. Look for a capture.',
    why: 'One capture stops the check and saves the queen. You never had to choose between them.',
  },
  {
    title: 'The pinned knight',
    fen: '6k1/8/8/2b5/8/2N5/P7/4K3 b - - 0 1',
    last: 'c5b4',
    move: 'a2a3',
    question: 'Which piece cannot move because the king is behind it?',
    focus: ['b4', 'e1'],
    arrows: ['b4c3'],
    options: ['c3', 'a2', 'e1'],
    answer: 'c3',
    notes: [
      'Your knight shields the king on e1. Moving it opens the diagonal.',
      'The pawn is beside the diagonal to your king.',
      'This is the king. Look for a piece standing between it and the bishop.',
    ],
    goal: 'Use your pawn to attack the bishop without moving the knight.',
    hint: 'Pawns walk forward but attack diagonally.',
    why: 'Your pawn attacks b4 while the knight keeps shielding the king. If the bishop retreats, look again before moving the knight.',
  },
  {
    title: 'Give your king air',
    fen: '6k1/3r4/8/8/8/R7/5PPP/6K1 b - - 0 1',
    last: 'd7d8',
    move: 'h2h3',
    question: 'Where could the black rook land to checkmate you on the first row?',
    focus: ['d8'],
    arrows: ['d8d1'],
    options: ['a1', 'd1', 'f1'],
    answer: 'd1',
    notes: [
      'The rook cannot reach a1 in one straight move.',
      'The open d column leads straight to d1. Your pawns shut the king in.',
      'The rook would need to turn a corner to reach f1.',
    ],
    goal: 'Open h2 for your king with a one-square pawn move.',
    hint: 'Look for the pawn in column h.',
    why: 'Your king can now escape to h2 after the rook checks. A quiet move can be a defence.',
  },
  {
    title: 'Get in the way',
    fen: '1nb1k2r/8/8/8/8/8/8/R5K1 w - - 0 1',
    last: 'a1e1',
    move: 'c8e6',
    question: 'Which piece is giving check to your black king?',
    focus: ['e8'],
    arrows: ['e1e8'],
    options: ['g1', 'b8', 'e1'],
    answer: 'e1',
    notes: [
      'The white king is too far away to attack e8.',
      'That knight is yours. Find an enemy piece on the king’s column.',
      'The rook has a clear path along the e column.',
    ],
    goal: 'Block this check with your bishop.',
    hint: 'Trace the diagonal from c8 until it crosses the e column.',
    why: 'The bishop stands on e6 between the rook and king. Sliding pieces cannot see through it.',
  },
  {
    title: 'Catch it now',
    fen: '6k1/3p4/8/4P3/8/8/8/R5K1 b - - 0 1',
    last: 'd7d5',
    move: 'e5d6',
    question: 'Which pawn just jumped two squares to land beside yours?',
    focus: ['e5'],
    arrows: [],
    options: ['d5', 'd6', 'e5'],
    answer: 'd5',
    notes: [
      'The pawn ended on d5. This turn only, you may take it as though it stopped on d6.',
      'The pawn crossed d6. Where did it land?',
      'That white pawn is yours. Look beside it.',
    ],
    goal: 'Use your pawn to capture the passing pawn.',
    hint: 'Move diagonally to the square it crossed.',
    why: 'That capture is called en passant. You landed on d6 and removed the pawn from d5.',
  },
  {
    title: 'Turn the tables',
    fen: '3r3k/8/8/8/2B5/5N2/8/3Q2K1 b - - 0 1',
    last: 'd8d4',
    move: 'f3d4',
    question: 'Which white piece is beside the rook on the same row?',
    focus: ['d4'],
    arrows: ['d4c4', 'd4d1'],
    options: ['d1', 'c4', 'f3'],
    answer: 'c4',
    notes: [
      'Your queen is on the same column, not the same row.',
      'The rook attacks both bishop and queen. You may be able to take it.',
      'Your knight is one row away and can jump.',
    ],
    goal: 'Use your knight to take the rook.',
    hint: 'Picture an L from f3 toward the centre.',
    why: 'The rook attacked your bishop and queen. Your knight removed the attacker before either piece had to move.',
  },
  {
    title: 'One last guard',
    fen: 'r5k1/5ppp/2n5/8/8/8/8/4R1K1 w - - 0 1',
    last: 'e1e8',
    move: 'a8e8',
    question: 'Which black piece can take the checking rook right now?',
    focus: ['e8'],
    arrows: ['a8e8'],
    options: ['c6', 'h7', 'a8'],
    answer: 'a8',
    notes: [
      'From c6 the knight would have to move two squares both ways.',
      'A black pawn takes toward smaller row numbers.',
      'Your rook still guards the last row.',
    ],
    goal: 'Take the checking rook before it traps your king.',
    hint: 'Look for a clear row between the two rooks.',
    why: 'Your king had no safe step. The distant rook could still capture the checking piece.',
  },
  {
    title: 'Trade, don’t panic',
    fen: '3qk3/8/8/8/4P3/8/8/R2Q2K1 b - - 0 1',
    last: 'd8d1',
    move: 'a1d1',
    question: 'Where did the enemy queen capture your queen?',
    focus: ['g1'],
    arrows: ['d1g1'],
    options: ['d1', 'a1', 'e4'],
    answer: 'd1',
    notes: [
      'The queen on d1 gives check. Look for a way to take it back.',
      'Your rook is still on a1. Look along its row.',
      'The pawn remains on e4. The captured queen stood on the first row.',
    ],
    goal: 'Answer the check by taking their queen.',
    hint: 'Follow the first row all the way from a1.',
    why: 'Moving your king alone would have left you a queen down. You traded queens and stopped the check.',
  },
  {
    title: 'A pawn with two jobs',
    fen: 'k7/4p3/8/8/3B1Q2/5N2/8/6K1 b - - 0 1',
    last: 'e7e5',
    move: 'f3e5',
    question: 'The pawn attacks your bishop. Which other piece is also in danger?',
    focus: ['e5', 'd4'],
    arrows: ['e5d4', 'e5f4'],
    options: ['g1', 'f4', 'f3'],
    answer: 'f4',
    notes: [
      'The king is too far from the pawn.',
      'The pawn attacks d4 and f4. It has forked your bishop and queen.',
      'The knight is two rows away. A pawn attacks only one row ahead.',
    ],
    goal: 'Use your knight to stop both attacks.',
    hint: 'Look for a knight jump ending on the pawn.',
    why: 'With the pawn gone, both pieces are safe. Before retreating, ask whether you can remove the threat.',
  },
  {
    title: 'Two checks at once',
    fen: '6k1/1b6/8/3n4/8/8/6K1/3R4 b - - 0 1',
    last: 'd5f4',
    move: 'g2g1',
    question: 'The knight checks you. Which other piece also gives check now?',
    focus: ['f4', 'g2'],
    arrows: ['f4g2', 'b7g2'],
    options: ['d5', 'f4', 'b7'],
    answer: 'b7',
    notes: [
      'The knight left d5, opening a diagonal behind it.',
      'That is the knight. Follow the line through its old square.',
      'The bishop on b7 also checks. This is double check.',
    ],
    goal: 'Move your king to row 1 on the same column.',
    hint: 'A double check requires a king move. Check the g column.',
    why: 'The king stepped off both attacks. Blocking just the bishop would not stop the knight.',
  },
  {
    title: 'A surprise queen',
    fen: '6k1/8/8/8/8/8/1p6/R5K1 b - - 0 1',
    last: 'b2b1q',
    move: 'a1b1',
    question: 'Where did the pawn turn into a queen?',
    focus: ['g1'],
    arrows: ['b1g1'],
    options: ['b1', 'b2', 'g1'],
    answer: 'b1',
    notes: [
      'The pawn reached b1 and became a queen with check.',
      'The pawn left b2. Promotion happens on the last row.',
      'Your king is on g1. Follow the check to the new queen.',
    ],
    goal: 'Capture the new queen with your rook.',
    hint: 'Look for your tower on the same row.',
    why: 'Your rook was beside the new queen and took it immediately.',
  },
  {
    title: 'Secure the king',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 4',
    last: 'g8f6',
    move: 'e1g1',
    question: 'Which white centre pawn did the arriving knight just attack?',
    focus: ['f6'],
    arrows: ['f6e4', 'd3e4'],
    options: ['d3', 'e4', 'f2'],
    answer: 'e4',
    notes: [
      'The knight cannot reach d3 from f6 in one jump.',
      'The knight can take e4. Your pawn on d3 already protects it.',
      'Your f2 pawn is closer to the king. Look for a central pawn.',
    ],
    goal: 'With the centre defended, castle on the king’s side.',
    hint: 'Move the king two squares toward the rook on h1.',
    why: 'Castling put your king behind its pawns and brought the rook closer to the centre.',
  },
  {
    title: 'Challenge the centre',
    fen: 'rnbqkbnr/pp2pppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4',
    last: 'f3d4',
    move: 'g8f6',
    question: 'Where did White’s knight just take your pawn?',
    focus: [],
    arrows: [],
    options: ['f3', 'd6', 'd4'],
    answer: 'd4',
    notes: [
      'The knight left f3. Follow its jump.',
      'Your d6 pawn is still there.',
      'The knight now stands on d4 beside White’s e4 pawn.',
    ],
    goal: 'Bring out your king’s knight so it attacks e4.',
    hint: 'From g8, find a square a knight’s jump away from e4.',
    why: 'Your knight on f6 now attacks the undefended pawn on e4.',
  },
  {
    title: 'The second defender',
    fen: 'rnbqkb1r/ppp2ppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR b KQkq - 3 4',
    last: 'f8e7',
    move: 'g5f6',
    question: 'Which new piece now stands between the knight and Black’s queen?',
    focus: ['f6', 'd8'],
    arrows: [],
    options: ['e7', 'd8', 'c8'],
    answer: 'e7',
    notes: [
      'The bishop blocked the line to the queen. The knight can now move without exposing her.',
      'That is the queen. Look one step along the diagonal.',
      'This bishop stayed at home. Look for the other one.',
    ],
    goal: 'Trade your bishop for the knight on f6.',
    hint: 'Follow the bishop’s diagonal from g5.',
    why: 'Black’s bishop on e7 can take your bishop on f6.',
  },
  {
    title: 'One step from promotion',
    fen: 'r5k1/8/4P3/8/8/8/8/6K1 w - - 0 1',
    last: 'e6e7',
    move: 'a8e8',
    question: 'Where could White’s pawn become a queen next turn?',
    focus: ['e7'],
    arrows: [],
    options: ['d8', 'e8', 'e7'],
    answer: 'e8',
    notes: [
      'A pawn can only move diagonally to capture. There is nothing on d8.',
      'The pawn is one step from e8. Occupy that square to stop it.',
      'That is the current square. Which square is directly ahead?',
    ],
    goal: 'Put a rook directly in front of the pawn.',
    hint: 'The rook can slide across row 8.',
    why: 'The rook blocks e8. That pawn cannot take straight ahead.',
  },
]

// Pre-index the shipped bank to keep launch and switching packs instant.
// Tests reconstruct and verify each choice. A source is used at most once.
const index = {
  forced:
    '0EMws 06GFd 0C587 0Imhd 06scF 031PB 0AFRX 07ZWX 01FCo 0A7eV 00XL2 0Ew8N 0971v 0FTtN 0MtG8 0MwR1 04ntl 0C4FM 04bxb 02Mfp 04k1Y 05nsE 0BDFq 0HJPY 00ICz 0FuFJ 0JGVg 00l68 0FAkv 0263h 07YoN 0B9iA 05HoS 074ux 0CmCn 05HEv 00rva 07wr7 0Clgm 01NPD 0KJ2C 0G5it 0NtlP 0DogY 0AFYZ 08zLJ 0LGm1 0Bz7e 0L3FE 0ABBc 0G0L9 0Ltas 0NUCt 01Jpm 0I4GW 0M6e1 0Kk46 0GpY2 0Og4O 06pDG 0ByKg 01d2J 06CUg 0NrDF 09KPu 0NYWd 01riG 0Kfdk 029M7 0LcG1 01Z1w 09c6n 051YJ 0KP8g 0OhZ5 097wk 0Ay2s 058MB 0OdFq 0A5sQ 05FEk 07tSd 0FRXk 0KpcZ 0JblX 08RJX 0I1MJ 0KXc1 0Bc8V 07Hd9 0CYaa 0LiLg 04DZk 0Mvwc 09nfc 08px6 0JQZ4 03Iup 0Cb7u 0O753 01wET 0E5pf 0M5Ln 062e9 0Bsf6 0IKMV 0IxiY 0J4hX 03uRJ 0HLAQ 0K3Ll 07iyz 0LWV1 0NDot 01JEA 0H1aa 0HE1I 0HY7v 0K4vt 0Iz8I 0KfyN'.split(
      ' ',
    ),
  survive:
    '0FpFX 0GlLG 0HfT3 0Fww5 02Lqe 0DJGQ 0339N 0KstB 078kF 08MJl 0NeaS 0OEvB 0GDxs 0FGiH 0BL0C 07nap 0GXIx 0E2B9 0J9s8 03c5v 0ISpP 0Jp7r 061oj 0NN19 0CBr6 0P7hV 0HMtv 05Fwk 0G4hS 0KVUP 01DhL 04LYr 0LmWt 091Mz 01efr 0LOlp 07r28 0Bpwo 0DzrA 02rAh 08DLo 0GDJS 03YFB 0DR3L 09J8i 0HsO6 0APYD 09OQD 0NL4m 0Nx4I 0Cw7w 005f3 0MzeU 0MLpv 09c0k 09cL6 03M6W 0HlyT 0L9QK 01RDK 0Adck 0JZOn 0J0xf 0Inj5 05Sdi 0HIfF 0KJqo 0Ngid 01A5W 00P81 0AeID 03BKg 0IJty'.split(
      ' ',
    ),
  capture:
    '0BtUA 09RCH 0Bv81 0IQWZ 0KyS6 05Jvu 0H6Dd 0P4nU 08tTe 03Vfo 09Lzt 0EjlR 0LRhO 07EIF 01lNV 0GvVQ 0MoE0 02utb 0A7YZ 049Js 0HOrn 0OElv 04CtU 0KTxB 0Mmnz 0BAKu 0DHSG 04Xuc 0A4K2 02W8D 09zOx 0OylA 0BHZb 07e4t 0LmpF 0IrKG 0Lsee 0ICJl 0DeDy 0MfFc 094TE 02Ojk 0CJ7z 0284p 02O8w 05VzD 0LxOR 0AK7p 0GkaR 0Ca9M 0BWMu 0KRQg 05Nmq 05010 0LsB9 03JmU 0HMBI 0MqhP 0Cz4W 0Ak5t 0CF33 0K9xB 0CGG1 0Nvjc 01243 0GBG4 0JbVv 0NNEC 09kWf 0Eic0 0HUvZ 040Jq 0NMn8 0B6s8 04UcL 0J2js 0Eki0 0GjFW 0CS5U 0KEkx 05kdD 04sEr 0DLyK 0DgEO 0CIIu 0BfnJ 03fg8 0IJ7g 0NmRM 08RX2 02p9D 0DedC 02370 0BlI4 0HSvH 0Kws1 07SAP 0LHg3 0AL2v 02NcP 06Wql 0Dj7f 0Gbrn 0Dt0i 05beD 03vcg 0BdCZ 00z9K 05iL1 0HdH1 05n2Y 00lex 05GEW 05cEL 0Ljdd 07KPd 0ItS3 0L9pX 0OYpw 09gkF 0Cfvp 0FGQR 04RyU 05NV9 0AByd 00qFT 04isr'.split(
      ' ',
    ),
  net: '08wWv 0L2Y9 01ivK 03QVV 0Nfqv 0ApoK 0DxAN 08X41 01ZHj 03PJo 0NgEL 0DUcv 02WK5 0JfkT 0JJS0 0KtKd 04p1J 033W8 0K7Lm 0OYyD 09LTe 01lVf 00jUu 0OOS6 0OLQl 04R7e 002vV 0OuiZ 0LVez 0DMIm 0NFgS 0HPrn 06IWX 050dT 0H2XQ 0Lnyu 02ry1 03Hed 0FBAg 05LRI 04dO2 0Mjqi 06pu4 01YDB 091Hn 01J5O 0IJeP 07Lk1 0EWvK 02qfr 005Ep 03UZ0 0NX0Z 0MmRt 0IM3n 0Fsum 09mRO 0LSuK 0KcR3 04oLf 0Cnug 0O0C6 0DhAU 04QlX 098RM 0KBXr 07wl3 00A9Q 0Ku43 04Mpq 0LHx6 0GuTp 0ICGl 0F5a5 0Ayii 009bn 0CSyl 0NESO 0BQWq 027QL 05Bly 09VqE 0L16J 0Jx1O 0AOTV 0HdHI 0DV13 032DK 094Ce 0AlPt 07dk5 0Jhyz 0Au3L 06lDi 06TaJ 0CSiR 0CV1e 07MLW 01c65 03Mlc 0J9yJ 0NU1v 0FrOV 0L1tK 0EXXY 0Cb6q 0OKgG 0M070 0OcCW 0A3Dq 0GdrS 0NCYa 026vm 0Ab9p 0O47h 096ps 0Fvwv 0NHh5 06IFD 04BFR 0FxNY 0NiXl 0IdCa 07i8C 0Iz1U 0EMGo 0Jwjl 00cl7 002Q2 06r2x 0MgOC 06Aiy 08xP8 01rWZ 06gjC 0Letg 0L6uG 06uYP 07VlN 09cDD 0NFDX 0Jtd7 06uW3 02EUf 07rM5 03kYO 03X8P 05A2g 0399s 0FOX5 09rKQ 0LyoM 0FPIc 02FVj 0M51x 01z4c 0GyKc 0Nfvw 00fZM 0C78f 0HQKE 0AIaM 0A1gU 0CHH6 09arM 0As0N 0E5J3 0AKXX 0KiSo 09kPv 0DMN2 07dR6 0MVCJ 0AdtC 0EKJl 0DIpI 0Drce 01p5M 0Gjvb 03vEG 03XdS 06Srr 0BrHk 0Jfs3 0D8vH 0H1GN 0Bd36 08mt3 0GPqB 0J0Ts 023qj 015mX 0FEEi 0Kalq 0FHPh 09FtK 0HAOv 0F1YX 0MVgZ 0Ntdw 0LO8f 0Mdrl 0Atvh 0Bj04 08GpS 00bJi 06aAU 0M2cj 00j1r 07p1C'.split(
    ' ',
  ),
  combo:
    '06FnM 0M2Lc 0Mzil 0FIJv 05wuR 02sGZ 0FiCr 083nr 0EkrH 07OpV 0A0WE 0JqYd 08yMf 09ZcB 0HzhH 0MIU4 05EXs 0DTOh 08Gmj 06dj7 0BQS5 0KFpr 0Evtx 0B0MH 0LtSN 0CYwL 0I4Wr 0Axem 0P5mz 0NTOl 05q11 052j3 0CL4I 0Ch44 0KJCl 00dzT 0AnEu 07Sg1 0Iam3 07uNx 0DIfp 08PgK 0KHJe 0OIqm 06oy2 0JCi1 07KDd 0KNZa 06fev 0F1QT 0AJ1B 01wS5 0FY0C 07OHG 0BXOg 0E0Eh 0MoIF 0M8rx 0NH0F 0NVIr 04PCA 08zS8 0Ckr9 0Htvc 0GAkN 0LnE4 08yAx 00CtS 0MQkn 0K6ik 0M0zR 0J02L 03jES 08N4L 0GhM8 01WoU 0GH7T 0NyjW 06Unf 05UHr 01NfS 0FGj0 0GpyZ 09K7c 0OMus 0Mz6E 0DC0x 0Aqo3 01GBu 0GrCZ 03BAr 0DukA 09JUw 0IXn3 04AXr 08HTe 0OujE 06HVd 0F9In 09tJM 0CWTj 02IiD 01jao 01EUl 0JnP1 06hFC 04WfL 08xqh 0FNgQ 0LybU 0A9zT 0KYmZ 0JOrA 0HWag 0HEko 09Aly 00rNc 0M4sz 06udd 0BM2T 06PHz 07KkQ 05mQm 0M90o 02MvQ 01XlK 0FBUL 05egf 0A9Wa 0EV7I 0EVg0 0KpjT 02nli 0KT8a 09Qv5 052aq 0Ejxh 0OcPH 00ZEc 0ArJV 0HVYz 0Di6g 07H9P 0C45d 01t6f 0EEFr 00FND 02NZR 01qh2 0MNrM 0CA66 0BJQ6 04LMD'.split(
      ' ',
    ),
}

export const kinds = ['trap', 'forced', 'survive', 'capture', 'net', 'combo', 'personal'] as const
export type Deck = Record<Kind, Card[]>
function bank(kind: keyof typeof index) {
  const reverse = kind === 'forced' || kind === 'survive'
  return [...index[kind], ...extra[kind]].flatMap((id) => {
    const entry = puzzleById(id)
    if (!entry) return []
    return [
      {
        kind,
        id: kind + '-' + id,
        fen: entry.fen,
        setup: entry.moves.slice(0, reverse ? 1 : 0),
        line: entry.moves.slice(reverse ? 1 : 0),
      },
    ]
  })
}
let bundled: Omit<Deck, 'personal'> | undefined
function builtInDeck() {
  return (bundled ??= {
    trap: traps.map((scene, i) => ({
      kind: 'trap',
      id: 'trap-' + (i + 1),
      fen: scene.fen,
      setup: [scene.last],
      line: [scene.move],
      scene,
    })),
    forced: bank('forced'),
    survive: bank('survive'),
    capture: bank('capture'),
    net: bank('net'),
    combo: bank('combo'),
  })
}
export function deck(retries: Puzzle[] = []): Deck {
  const personal: Card[] = []
  for (const p of retries) {
    try {
      const line = p.moves.slice(0, p.moves.length >= 3 ? 3 : 1)
      if (
        line.length &&
        typeof p.id === 'string' &&
        line.every((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) &&
        replay(p.fen, line)
      )
        personal.push({ kind: 'personal', id: 'personal-' + p.id, fen: p.fen, setup: [], line })
    } catch {
      /* Ignore an unavailable or malformed review position. */
    }
  }
  return { ...builtInDeck(), personal }
}
export type Run = {
  mixed?: boolean
  id: string
  kind: Kind
  moves: string[]
  helped?: boolean
  picked?: string
  note?: string
  wrong?: string
  counter?: string
  show?: boolean
  hint?: number
  done?: boolean
  inspect?: Square
}
export type Progress = {
  run?: Run
  saved?: Partial<Record<Kind, Run>>
  savedMix?: Run
  lobby?: boolean
  solvedAt?: Record<string, number>
  marks?: Record<string, 'clean' | 'practice' | 'tried'>
}
export function fresh(c: Card, helped = false): Run {
  return { id: c.id, kind: c.kind, moves: [], helped }
}
export function location(card: Card, moves: string[] = []) {
  return replay(card.fen, [...card.setup, ...moves])
}
export function nextCard(pack: Card[], marks: NonNullable<Progress['marks']>, current?: string) {
  const start = pack.findIndex((c) => c.id === current) + 1
  const order = [...pack.slice(start), ...pack.slice(0, start)].filter((c) => c.id !== current)
  return (
    order.find((c) => !marks[c.id]) ||
    order.find((c) => marks[c.id] === 'tried') ||
    order.find((c) => marks[c.id] === 'practice') ||
    order[0] ||
    pack[0]
  )
}
// Give each skill equal weight even though the packs have different sizes.
export function mixedCard(packs: Deck, progress: Progress, random = Math.random): Card {
  const marks = progress.marks || {}
  const reserved = new Set(Object.values(progress.saved || {}).map((r) => r?.id))
  if (progress.run) reserved.add(progress.run.id)
  const groups = kinds
    .filter((k) => k !== 'personal' && k !== progress.run?.kind)
    .map((k) => packs[k].filter((c) => !reserved.has(c.id)))
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  for (const allow of [(c: Card) => !marks[c.id], (c: Card) => marks[c.id] === 'tried', () => true]) {
    const available = groups.map((g) => g.filter(allow)).filter((g) => g.length)
    if (available.length) return pick(pick(available))
  }
  return packs.trap[0]
}
export const side = (c: Color) => (c === 'w' ? 'White' : 'Black')
const other = (c: Color) => (c === 'w' ? 'b' : 'w')
const name = (m: Move) => pieceNames[m.piece] + ' on ' + m.from
const piece = (b: Chess, s: Square) =>
  b.get(s) ? pieceNames[b.get(s)!.type] + ' on ' + s : 'empty square ' + s
const mate = (b: Chess) => b.moves({ verbose: true }).find((m) => m.san.endsWith('#'))
const canMate = (b: Chess) => b.moves().some((m) => m.endsWith('#'))
function punishment(m: Move) {
  return new Chess(m.after).moves({ verbose: true }).find((r) => r.to === m.to || r.san.endsWith('#'))
}
export function free(m: Move) {
  return !!m.captured && !m.isEnPassant() && !punishment(m)
}
const safeEscape = (m: Move) => !canMate(new Chess(m.after))
export function escapeMoves(b: Chess) {
  return b.moves({ verbose: true }).filter(safeEscape)
}
export function solution(c: Card, moves: string[]) {
  if (c.kind === 'survive') return location(c, moves).moves({ verbose: true }).find(safeEscape)!.lan
  if (c.kind === 'combo' && moves.length === 2) return mate(location(c, moves))!.lan
  return c.line[moves.length]
}

type Choice = {
  // Neutral before answering. Only verified attack paths belong to the explanation.
  focus: Square[]
  arrows: string[]
  question: string
  answer: Square
  options: Square[]
  notes: string[]
  hint: string
  reply?: string
}
function trio(id: string, target: Square, pool: Square[], exclude: Square[]) {
  const options = [...new Set([...pool, ...SQUARES])]
    .filter((s) => s !== target && !exclude.includes(s))
    .slice(0, 2)
  options.splice([...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 3, 0, target)
  return options
}
function enemySquares(b: Chess) {
  return b
    .board()
    .flat()
    .filter((p) => p && p.color !== b.turn() && p.type !== 'k')
    .map((p) => p!.square)
}
export function question(c: Card, moves: string[] = [], board?: Chess): Choice | undefined {
  const b = board ?? location(c, moves)
  if (
    moves.length === 1 &&
    (c.kind === 'combo' || c.kind === 'personal') &&
    c.line.length > 1 &&
    !b.isCheckmate()
  ) {
    const replies = b.moves({ verbose: true })
    const r = moves[0] === c.line[0] ? replies.find((r) => r.lan === c.line[1])! : replies[0]
    const own = b
      .board()
      .flat()
      .filter((p) => p && p.color === b.turn())
      .map((p) => p!.square)
    const options = trio(
      c.id,
      r.to,
      [...neighbours(r.to), ...own],
      replies
        .filter((m) => m.from === r.from)
        .map((m) => m.to)
        .concat(r.from),
    )
    return {
      question: 'Where can the ' + name(r) + ' legally move?',
      focus: [r.from],
      arrows: [r.from + r.to],
      answer: r.to,
      options,
      reply: r.lan,
      hint: b.isCheck() ? 'The reply must end the check.' : 'Only one numbered square works for this piece.',
      notes: options.map((s) =>
        s === r.to
          ? 'The ' + pieceNames[r.piece] + ' can reach ' + s + '.'
          : b.get(s)?.color === b.turn()
            ? 'Their own ' + piece(b, s) + ' stands there.'
            : 'The ' + name(r) + ' cannot legally reach ' + s + ' here.',
      ),
    }
  }
  if (moves.length) return
  if (c.scene) return { ...c.scene, hint: 'Choose Watch to replay the last move.' }
  if (c.kind === 'forced' || c.kind === 'survive') {
    const king = b.findPiece({ type: 'k', color: b.turn() })[0]
    const checkers = b.attackers(king, other(b.turn()))
    const checker = checkers[0]
    const options = trio(c.id, checker, enemySquares(b), checkers)
    return {
      question:
        checkers.length > 1
          ? 'Double check. Which numbered piece is one of the attackers?'
          : 'Which piece is checking your king?',
      focus: [king],
      arrows: checkers.map((s) => s + king),
      answer: checker,
      options,
      hint: 'Trace attacks toward your king on ' + king + '. A knight can jump.',
      notes: options.map((s) =>
        s === checker
          ? checkers.length > 1
            ? 'The ' +
              checkers.map((s) => piece(b, s)).join(' and the ') +
              ' both check your king on ' +
              king +
              '.'
            : 'The ' + piece(b, s) + ' attacks your king on ' + king + '.'
          : 'The ' + piece(b, s) + ' does not give check on ' + king + '. Try another square.',
      ),
    }
  }
  if (c.kind === 'capture') {
    const moves = b.moves({ verbose: true })
    const target = c.line[0].slice(2, 4) as Square
    // A second piece could capture the same target safely. Exclude that square
    // from the alternatives and reuse each tested reply in the feedback.
    const safe = new Set([target])
    const counters = new Map<Square, { grab: Move; reply: Move }>()
    for (const grab of moves) {
      if (!grab.captured || grab.isEnPassant() || safe.has(grab.to)) continue
      const reply = punishment(grab)
      if (!reply) safe.add(grab.to)
      else if (!counters.has(grab.to)) counters.set(grab.to, { grab, reply })
    }
    const options = trio(
      c.id,
      target,
      [...moves.filter((m) => m.captured).map((m) => m.to), ...enemySquares(b)],
      [...safe],
    )
    return {
      question: 'Which piece can you take safely?',
      focus: [],
      arrows: [],
      answer: target,
      options,
      hint: 'After you take it, can they take back or give mate?',
      notes: options.map((s) => {
        if (s === target)
          return 'You can take the ' + piece(b, s) + ' without being taken back on that square.'
        const counter = counters.get(s)
        if (!counter) return 'You have no legal capture on ' + s + '.'
        const { grab, reply } = counter
        return reply.san.endsWith('#')
          ? 'That capture allows mate on ' + reply.to + '.'
          : 'After the ' + name(grab) + ' takes, the ' + name(reply) + ' can take back.'
      }),
    }
  }
}
export function neighbours(s: Square) {
  return SQUARES.filter(
    (q) => q !== s && Math.abs(q.charCodeAt(0) - s.charCodeAt(0)) <= 1 && Math.abs(+q[1] - +s[1]) <= 1,
  )
}
// Keep the diagram in the same orientation and clip it at the board edges.
export function exitDiagram(king: Square, flip: boolean) {
  const nearby = neighbours(king)
  const squares = SQUARES.filter((s) => s === king || nearby.includes(s))
  const columns = new Set(squares.map((s) => s[0])).size
  return { squares: flip ? squares.reverse() : squares, columns }
}
export function exits(b: Chess) {
  const king = b.findPiece({ type: 'k', color: b.turn() })[0]
  const without = new Chess(b.fen())
  without.remove(king)
  return neighbours(king).map((square) => {
    const occupant = b.get(square)
    const guards = without.attackers(square, other(b.turn()))
    const blocked = occupant?.color === b.turn()
    const reason = blocked
      ? 'The king’s own ' +
        pieceNames[occupant.type] +
        ' occupies ' +
        square +
        '. It cannot land on a friendly piece.'
      : guards.length
        ? 'The ' +
          piece(b, guards[0]) +
          ' guards ' +
          square +
          '.' +
          (occupant
            ? ' Even capturing the ' + pieceNames[occupant.type] + ' there would leave the king in check.'
            : '')
        : 'This is an escape square.'
    return {
      square,
      guards,
      blocked,
      reason:
        !blocked && guards.length && !b.attackers(square, other(b.turn())).includes(guards[0])
          ? 'As the king leaves ' +
            king +
            ', the ' +
            piece(b, guards[0]) +
            ' gains a clear line to ' +
            square +
            '.'
          : reason,
      arrow: !blocked && guards.length ? guards[0] + square : undefined,
    }
  })
}
type Result = { right: boolean; note: string; counter?: string }
export function assess(c: Card, moves: string[], u: string): Result {
  const b = location(c, moves)
  const m = b.move(u)
  if (b.isCheckmate())
    return {
      right: true,
      note: 'Checkmate. The king cannot escape, capture the attacker or block the check.',
    }
  const replies = b.moves({ verbose: true })
  const mateNow = replies.find((r) => r.san.endsWith('#'))
  if (c.kind === 'combo' && !moves.length) {
    if (!replies.length || b.isDraw())
      return { right: false, note: 'This draws the game. Keep the king under pressure.' }
    const escape = replies.find((r) => !canMate(new Chess(r.after)))
    if (escape)
      return {
        right: false,
        note: 'The ' + name(escape) + ' can play to ' + escape.to + '. Then you have no mate in one.',
        counter: escape.lan,
      }
    return { right: true, note: 'Every legal reply now allows mate in one. Read the other side’s move.' }
  }
  if (c.kind === 'personal' && u === c.line[moves.length])
    return {
      right: true,
      note: 'You found the move from your saved analysis. Compare this position with the one you played.',
    }
  if (c.kind === 'forced')
    return {
      right: true,
      note:
        'The only legal move gets your king out of check.' +
        (mateNow ? ' The next move can still be mate.' : ' Check again for threats.'),
    }
  if (mateNow)
    return {
      right: false,
      note: 'The ' + name(mateNow) + ' can deliver checkmate on ' + mateNow.to + '.',
      counter: mateNow.lan,
    }
  if (c.kind === 'trap' && u === c.line[0]) return { right: true, note: c.scene!.why }
  if (c.kind === 'survive')
    return { right: true, note: 'Your king is out of check. No legal reply can checkmate you immediately.' }
  if (c.kind === 'capture') {
    if (!m.captured || m.isEnPassant())
      return {
        right: false,
        note: 'Look for a capture on an occupied square. Compare the pieces that could take yours back.',
      }
    const r = replies.find((r) => r.to === m.to)
    if (r)
      return {
        right: false,
        note:
          'The ' +
          name(r) +
          ' can take your ' +
          pieceNames[m.promotion ?? m.piece] +
          ' back on ' +
          m.to +
          '.',
        counter: r.lan,
      }
    return {
      right: true,
      note:
        'You took a ' +
        pieceNames[m.captured] +
        ' on ' +
        m.to +
        '. No piece can take yours back there immediately.',
    }
  }
  if (c.kind === 'net' || c.kind === 'combo') {
    if (b.isStalemate())
      return { right: false, note: 'Stalemate. The king has no legal move, but it is not in check.' }
    if (b.isCheck() && replies.length) {
      const r = replies[0]
      return {
        right: false,
        note:
          'Check, but the ' +
          name(r) +
          ' can ' +
          (r.captured ? 'capture on ' : r.piece === 'k' ? 'escape to ' : 'block on ') +
          r.to +
          '.',
        counter: r.lan,
      }
    }
    return {
      right: false,
      note: 'The move to ' + m.to + ' leaves the king out of check. Look for a check that closes every exit.',
    }
  }
  if (c.kind === 'personal')
    return { right: false, note: 'A legal move outside your saved line. Try to recall the move from Review.' }
  const loss = replies.find((r) => r.to === m.to && r.captured)
  return loss
    ? {
        right: false,
        note: 'The ' + name(loss) + ' can take back on ' + loss.to + '. Try the assigned plan.',
        counter: loss.lan,
      }
    : {
        right: false,
        note: 'That move to ' + m.to + ' is legal. This exercise asks you to try a different idea.',
      }
}

export function task(c: Card, moves: string[]) {
  const stageTwo = moves.length === 2
  const goal = {
    trap: c.scene?.goal || '',
    forced: 'Find the only way out of check.',
    survive: 'Escape check and survive their next move.',
    capture: 'Take a piece. Avoid an immediate recapture or mate.',
    net: 'Checkmate in one.',
    combo: stageTwo ? 'Finish with checkmate now.' : 'Force checkmate in two moves or fewer.',
    personal: stageTwo ? 'Find the follow-up saved in Review.' : 'Recall the move you saved.',
  }[c.kind]
  const hint = {
    trap: c.scene?.hint || '',
    forced: 'Can the king step away? Can you take the attacker or get in its way?',
    survive: 'Check the enemy’s next checks before picking a safe move.',
    capture: 'Look for an enemy piece with too little protection.',
    net: 'List every check. Which one takes away the last escape?',
    combo: stageTwo
      ? 'Look for the new weakness after that reply.'
      : 'Start with checks. Picture where their king could go next.',
    personal: 'Think back to the move you saved. Look for checks, captures and threats.',
  }[c.kind]
  return { goal, hint }
}

// Keep the diagram on the same board as the active question. A hypothetical
// refutation becomes a move arrow only after Show reply changes the board.
export function arenaCue(
  card: Card,
  run: Run,
  previewing = false,
  selected = '',
  board = location(card, run.moves),
  q = run.done ? undefined : question(card, run.moves, board),
): PracticeCue {
  const { moves, wrong, counter, show, hint = 0, picked, done, inspect } = run
  if (wrong && show && counter) {
    const visible = location(card, [...moves, wrong, ...(previewing ? [] : [counter])])
    const view = positionCue(visible)
    if (!previewing && visible.isCheckmate()) {
      const last = visible.history({ verbose: true }).at(-1)!
      const king = visible.findPiece({ type: 'k', color: visible.turn() })[0]
      const guard = visible.attackers(last.to, last.color)[0]
      if (guard && visible.attackers(king, last.color).includes(last.to)) {
        const text = view.text + ' The ' + piece(visible, guard) + ' guards it on ' + last.to + '.'
        return practiceCue(text, [...view.arrows, guard + last.to], [...view.highlights, guard])
      }
    }
    return view
  }
  if (done) {
    if (inspect && board.isCheckmate()) {
      const exit = exits(board).find((d) => d.square === inspect)
      if (exit)
        return practiceCue(exit.reason, exit.arrow ? [exit.arrow] : [], [inspect, ...references(exit.reason)])
    }
    const view = positionCue(board)
    const text = board.isCheckmate() || board.isDraw() ? view.text : card.scene?.why || run.note || view.text
    return practiceCue(text, view.arrows, [...view.highlights, ...references(text)], 'right')
  }
  if (q && picked !== q.answer) {
    const answer = hint >= 2
    const note = picked ? q.notes[q.options.indexOf(picked as Square)] : ''
    const text = answer ? 'Choose ' + q.answer + '.' : hint ? q.hint : note || q.question
    const arrows = answer ? q.arrows : []
    const marks = [...q.focus, ...references(text), ...arrows.flatMap((a) => [a.slice(0, 2), a.slice(2)])]
    return practiceCue(text, arrows, marks)
  }
  if (wrong && !selected) {
    const view = retryCue(board, wrong, run.note)
    // A promotion choice can be wrong even though the square was right.
    if (wrong.length === 5 && wrong.slice(0, 4) === solution(card, moves).slice(0, 4)) delete view.retrySquare
    return view
  }
  const { goal, hint: clue } = task(card, moves)
  if (hint) return hintCue(board, solution(card, moves), hint === 1 ? 1 : 4, clue)
  if (selected) return practiceCue('', [], references(goal))
  if (q && picked === q.answer) {
    const text = run.note ? q.notes[q.options.indexOf(q.answer)] : ''
    const marks = [...references(goal), ...references(text), ...(text ? [q.answer, ...q.focus] : [])]
    // The opponent's pawn is removed, but only the empty crossing square is a target.
    const ep = board.fen().split(' ')[3]
    if (ep !== '-' && card.scene && q.answer === ep[0] + (board.turn() === 'w' ? '5' : '4'))
      return practiceCue(
        text,
        [],
        marks.filter((s) => s !== q.answer),
      )
    const arrows = text ? q.arrows : []
    return practiceCue(text, arrows, [...marks, ...arrows.flatMap((a) => [a.slice(0, 2), a.slice(2)])])
  }
  if (moves.length) return positionCue(board)
  return practiceCue('', [], references(goal))
}
