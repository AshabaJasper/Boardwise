// Play real exercises in a clean profile so arrows follow the controls and pieces that teach each step.
export default async function training({ page, open, click, move, shot, button }) {
  const square = (s) => page.locator('[data-square="' + s + '"]')
  const tap = (s) => square(s).click()
  const pane = { width: 550 }

  await open('learn')
  await click('All lessons')
  await shot(
    'learn-path',
    'Pick a lesson',
    'Open All lessons. Choose a chapter, then tap a lesson. Start with Meet the rook.',
    page.locator('.lp-route button').first(),
    { width: 654, x: 0.27, y: 0.59 },
  )
  await page.locator('.lp-route button').first().click()
  await shot(
    'learn-spot',
    'Spot the square',
    'Blue means Spot. Tap a number on the board or below the question. Your piece stays put.',
    square('d5'),
    { width: 500, x: 0.45, y: 0.38 },
  )
  await tap('d5')
  await click('Hint')
  await click('Which piece?')
  await shot(
    'learn-hint',
    'Get a clue',
    'Tap Hint → Which piece? → Show arrow. A move you solve with help counts as practice.',
    button('Show arrow'),
    { width: 540, x: 0.254, y: 0.384 },
  )
  await click('Show arrow')
  await tap('d4')
  await shot(
    'learn-play',
    'Make your move',
    'Tap the rook, then the gold square. Rd7 means move the rook to column d, row 7.',
    square('d7'),
    { width: 710, x: 0.46, y: 0.31 },
  )
  await tap('d7')
  await shot(
    'learn-check',
    'Check your understanding',
    'The last move saves the lesson. Try the optional question or tap Show me why for a replay.',
    button('Show me why'),
    { width: 560, x: 0.83, y: 0.64 },
  )
  await click('Practise this position')
  await shot(
    'learn-practise',
    'Try a different idea',
    'Open Practise this position. Rehearse the lesson or try both sides with Free play.',
    button('Free play'),
    { width: 570, x: 0.73, y: 0.452 },
  )
  await click('Back to lesson')
  await page.keyboard.press('2')
  await page.getByText('That’s right!', { exact: true }).waitFor()
  await shot(
    'learn-next',
    'Keep going',
    'Next lesson opens your next unfinished lesson. Choose Replay to try this one again.',
    button('Try another rook'),
    { width: 597, y: 0.665 },
  )

  await open('learn', { train: { learn: { id: 'c01-l04', moves: ['d1a4'], cursor: 1 } } })
  await shot(
    'learn-predict',
    'Predict a reply',
    'Purple means Predict. Choose where Black’s pawn can go. Show reply plays the move on the board.',
    page.locator('.lesson-check .options button').nth(1),
    { width: 540, y: 0.52 },
  )
  await open('puzzles', { train: { puzzles: { id: '02NvQ' } } })
  await shot(
    'puzzles-skill',
    'Pick a skill',
    'Try Quick wins for one or two moves. Pick Mixed to work out the idea on your own.',
    button('Quick wins'),
    { width: 545, y: 0.34 },
  )
  await click('Filters')
  await page.locator('.pane select').nth(2).selectOption('mateIn1')
  await shot(
    'puzzles-filters',
    'Set a goal',
    'Open Filters. Choose Mate in one for a one-move win, then tap Start practice.',
    page.locator('.pane select').nth(2),
    { width: 590, y: 0.61 },
  )
  await click('Back')
  await shot(
    'puzzles-clue',
    'Look for a strong move',
    'Play the colour shown. Tap Hint for a clue, or Reveal move to see the solution.',
    button('Hint'),
    { width: 545, x: 0.24, y: 0.56 },
  )
  await move('e8e1')
  await page.getByText('Another mate!', { exact: true }).waitFor()
  await shot(
    'puzzles-mate',
    'Found a different win?',
    'A different checkmate counts. Here the rook captures on e1 and traps the king on d1.',
    square('e1'),
    { width: 615, x: 0.45, y: 0.18 },
  )
  await shot(
    'puzzles-explain',
    'See why it worked',
    'Tap Why this move worked for a diagram. Review line lets you explore other moves.',
    button('Why this move worked'),
    { width: 595, y: 0.775 },
  )

  await open('lab')
  await shot(
    'lab-route',
    'Think one reply ahead',
    'Green is your move. Blue is their reply. The solid box shows whose turn it is. Tap a number.',
    page.locator('.calc-line li').nth(1),
    { width: 625, y: 0.423 },
  )
  await tap('f7')
  await shot(
    'lab-reply',
    'Take their side',
    'The knight attacks both king and queen. Tap where the king can escape, then take the queen.',
    square('g8'),
    { width: 529, x: 0.66, y: 0.23 },
  )
  await open('lab', { calcExplained: true, train: { lab: { id: '0Evtx', mode: 'guided', length: 2 } } })
  await shot(
    'lab-settings',
    'Start a drill',
    'Choose Guided to reveal each reply. Frozen board keeps the pieces still while you play both sides.',
    page.getByLabel('Mode', { exact: true }),
    { width: 564, x: 0.73, y: 0.714 },
  )
  await move('g7g2')
  await shot(
    'lab-predict',
    'Guess before you look',
    'Imagine their best move. Tap Show reply, then play your next move. Open Read the board for details.',
    button('Show reply'),
    { width: 580, y: 0.74 },
  )
  await click('Show reply')
  await move('g2g1')
  await click('Black')
  await shot(
    'lab-evaluate',
    'Who is ahead?',
    'Choose the stronger side or Level for a tie. Tap Submit prediction to see your result.',
    button('Black'),
    { width: 580, x: 0.61, y: 0.69 },
  )
  await click('Submit prediction')
  await shot(
    'lab-compare',
    'Compare the moves',
    'Tap a move under Yours or Training. The board and owl switch to that move. The outlined move is selected.',
    page.locator('.bw-line').nth(1).locator('button').first(),
    { width: 585, x: 0.288, y: 0.745 },
  )

  await click('Quiet plans')
  await move('e1g1')
  await move('g8f6')
  await page.getByLabel('Plan', { exact: true }).fill('My king is safe, but the knight attacks my e4 pawn.')
  await page.getByLabel('Plan', { exact: true }).blur()
  await shot(
    'lab-plans',
    'Compare two ideas',
    'In Quiet plans, play a move and reply. Note a benefit and a risk. Save and try another idea.',
    button('Save candidate'),
    { width: 628, y: 0.907 },
  )

  await open('puzzles', { arenaOpen: true })
  await shot(
    'arena-trap',
    'Train one skill at a time',
    'Open Challenge room in Puzzles. Start with Beat the trap or tap Shuffle skills for a mix.',
    button('Beat the trap'),
    { width: 538, x: 0.4, y: 0.657 },
  )
  await click('Beat the trap')
  await shot(
    'arena-danger',
    'Spot the danger',
    'Tap the square White threatens. Here the queen on h5 and bishop on c4 both target f7.',
    square('f7'),
    { width: 692, x: 0.324, y: 0.69 },
  )
  await tap('f7')
  await move('g8f6')
  await shot(
    'arena-reply',
    'What if you miss it?',
    'Here the knight failed to stop the attack. Tap Show reply to see how White wins.',
    button('Show reply'),
    { width: 580, y: 0.66 },
  )
  await click('Show reply')
  await shot(
    'arena-try',
    'Read the counterattack',
    'White took the pawn and won. Tap Try again and block the queen with your pawn instead.',
    square('f7'),
    { width: 692, x: 0.324, y: 0.69 },
  )
  await click('Try again')
  await move('g7g6')
  await shot(
    'arena-next',
    'Make it stick',
    'Retry without help or move on with Next challenge. All challenges takes you back to the list.',
    button('Next challenge'),
    { ...pane, x: 0.4, y: 0.75 },
  )
  await click('All challenges')
  await click('Close every exit')
  await move('e3e8')
  const exit = page.locator('.ar-exits button').first()
  await exit.click()
  await shot(
    'arena-exits',
    'Why can’t the king escape?',
    'In Close every exit, deliver checkmate. Tap a square beside the king to see why it’s blocked.',
    exit,
    { width: 553, x: 0.115, y: 0.639 },
  )
}
