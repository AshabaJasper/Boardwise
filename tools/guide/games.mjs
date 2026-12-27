// These examples run in a fresh Playwright context. Keep all games and notes fictional.
export default async function games({ page, open, click, move, shot, button }) {
  const square = (s) => page.locator('[data-square="' + s + '"]')

  // Centre the crop on the panel, even when the highlighted control sits at one edge.
  async function panel(id, title, body, target, { width, y }) {
    await target.waitFor()
    const [pane, box] = await Promise.all([page.locator('.pane').boundingBox(), target.boundingBox()])
    const x = 0.5 + (box.x + box.width / 2 - pane.x - pane.width / 2) / width
    await shot(id, title, body, target, { width, x, y })
  }

  await open('play')
  await panel(
    'play-opponent',
    'Choose your opponent',
    'Try Easy against the computer. For two people sharing a device, pick Play my cousin.',
    button('Easy'),
    { width: 628, y: 0.485 },
  )
  await page.getByLabel('Game type').selectOption('quiet')
  await panel(
    'play-rules',
    'Choose a game type',
    'Friendly gives you tips and takebacks. Competition locks both until the game ends.',
    page.getByLabel('Game type'),
    { width: 590, y: 0.42 },
  )
  await page.getByLabel('Game type').selectOption('friendly')
  await page.getByLabel('Clock').selectOption('10+5')
  await panel(
    'play-clock',
    'Set your game clock',
    '10 + 5 gives you ten minutes plus five seconds per move. Try Untimed, then tap Start game.',
    page.getByLabel('Clock'),
    { width: 605, y: 0.42 },
  )
  await page.getByLabel('Clock').selectOption('0')
  // The Easy opponent adds random variation. Fix its seed for repeatable screenshots.
  await page.evaluate(() => {
    let seed = 5
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  await click('Start game')
  await square('e2').click()
  await shot(
    'play-pawn',
    'Make your first move',
    'Tap the pawn on e2. The dots show its moves. Tap e4 to move two squares towards the centre.',
    square('e4'),
    { width: 650, x: 0.557, y: 0.185 },
  )
  await square('e4').click()
  await page.locator('.reaction-line').nth(1).waitFor()
  await panel(
    'play-reaction',
    'Read both moves',
    'After the reply, tap Why? for the reason or Show on board to see the idea.',
    button('Why?'),
    { width: 572, y: 0.69 },
  )
  await panel(
    'play-undo',
    'Try a different idea',
    'Take back undoes your move and the reply. To look back without undoing, open History.',
    button('Take back'),
    { width: 584, y: 0.312 },
  )
  await click('Restart on Easy')
  await shot(
    'play-restart',
    'Stuck in a friendly game?',
    'Tap Restart on Easy, then Start on Easy. Choose Keep game to return without restarting.',
    button('Start on Easy'),
    { width: 540, x: 0.66, y: 0.71 },
  )
  await click('Keep game')
  await click('Take back')
  await square('e2').locator('img').waitFor()
  await click('Resign')
  await click('Confirm resignation')
  await panel(
    'play-rematch',
    'Play the computer again',
    'Rematch on Easy keeps your starting position, colour and clock. Your last result stays saved.',
    button('Rematch on Easy'),
    { width: 584, y: 0.44 },
  )

  // Match the four half-moves used in the Review walkthrough.
  await open('play')
  await click('Play my cousin')
  await click('Start game')
  for (const u of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) await move(u)
  await panel(
    'play-result',
    'Learn from the result',
    'Tap Review game to find your turning points. The owl checks the side you played.',
    button('Review game'),
    { width: 612, y: 0.617 },
  )

  await click('Review game')
  await panel(
    'review-turn',
    'See what you played',
    'The arrow marks your original move. See the reply shows what it allowed.',
    button('See the reply'),
    { width: 588, y: 0.72 },
  )
  await click('See the reply')
  await panel(
    'review-rewind',
    'Try that turn again',
    'Watch reply shows the threat. Try again rewinds to the same board so you can defend.',
    button('Try again'),
    { width: 586, y: 0.7 },
  )
  await click('Try again')
  await move('g2g3')
  await panel(
    'review-compare',
    'Compare the moves',
    'Switch between Original and Your retry. Save to Puzzles keeps this position for later.',
    button('Your retry'),
    { width: 587, y: 0.48 },
  )
  await open('review')
  await shot(
    'review-open',
    'Replay a game',
    'Choose Open for a saved game or a file. To build a position piece by piece, use Set up.',
    button('Open'),
    { width: 642, x: 0.773, y: 0.13 },
  )
  await click('Open')
  await page.getByLabel('Paste game or position').fill('1. f3 e5 2. g4 Qh4# 0-1')
  await page.getByLabel('Paste game or position').blur()
  await panel(
    'review-pgn',
    'Load a game or a position',
    'PGN holds a game’s moves. FEN holds one position. Choose the format, then paste or import.',
    button('PGN · game'),
    { width: 580, y: 0.22 },
  )
  await click('Load pasted PGN')
  const afterReply = page.locator('.moveline button').nth(1)
  await afterReply.click()
  await panel(
    'review-history',
    'Find the turning point',
    'Tap a move in History. Play a different move from there and the original game stays saved.',
    afterReply,
    { width: 594, y: 0.56 },
  )
  await click('Notes')
  await page.locator('.review-tools textarea').fill('I missed the diagonal to my king on e1.')
  await page.locator('.review-tools textarea').blur()
  await panel(
    'review-notes',
    'Record your thinking',
    'In Notes, write what you noticed. Notes and arrows stay with this position when you export PGN.',
    button('Notes'),
    { width: 618, y: 0.102 },
  )
  await click('Analysis')
  await panel(
    'review-analysis',
    'Check your idea',
    'Write your idea in Analysis. Stockfish, the chess engine, can check one move or the whole game.',
    button('Compare next move'),
    { width: 557, y: 0.888 },
  )
  await click('Compare next move')
  await button('Save and retry mistake').waitFor({ timeout: 25000 })
  await panel(
    'review-retry',
    'Turn a mistake into a puzzle',
    'Compare your move with Stockfish’s. Tap Save and retry mistake to practise it in Puzzles.',
    button('Save and retry mistake'),
    { width: 578, y: 0.792 },
  )

  await open('study')
  const study = page.locator('.pane select')
  await panel(
    'study-line',
    'One position, three endings',
    'Line picks an ending to follow. Start with The immediate trap to see a quick checkmate.',
    study.first(),
    { width: 598, y: 0.19 },
  )
  await panel(
    'study-watch',
    'Predict the next move',
    'In Watch, guess first. Show move advances one turn. Play runs to the next key moment.',
    button('Show move'),
    { width: 558, y: 0.563 },
  )
  for (let i = 0; i < 5; i++) await click('Show move')
  await square('h7').click()
  await shot(
    'study-exit',
    'Why can’t the king escape?',
    'When White is checkmated, tap a square beside the king. Here the rook on h4 guards h7.',
    square('h7'),
    { width: 721, x: 0.899, y: 0.317 },
  )
  await study.first().selectOption('1')
  await study.nth(1).selectOption('white')
  await panel(
    'study-role',
    'Take either side',
    'In How to play, choose a side to attack or defend. Explore freely lets you try both sides.',
    study.nth(1),
    { width: 584, y: 0.427 },
  )
  await click('Show move')
  await panel(
    'study-branch',
    'Test a different ending',
    'Choose Branch here to explore in Review, or Play it out to start a game from this position.',
    button('Branch here'),
    { width: 564, y: 0.668 },
  )

  await open('coach', {
    position: { fen: '6k1/8/8/8/3R4/8/8/6K1 w - - 0 1', moves: ['d4d7'], title: 'Meet the rook' },
    returnPage: 'learn',
  })
  await panel(
    'coach-question',
    'Test yourself',
    'Open Coach from a board. Tap a numbered square or its matching answer. Hint gives you a clue.',
    button('Hint'),
    { width: 553, y: 0.629 },
  )
  await shot(
    'coach-answer',
    'Read the board',
    'The white rook guards row 7. Of the three choices, only 3 on h8 keeps the black king safe.',
    square('g8'),
    { width: 632, x: 0.784, y: 0.189 },
  )
  await click('Hint')
  await panel(
    'coach-read',
    'Ask about a move',
    'Tap a suggested question or type your own. Try “What does Rd7 mean?” to read the last move.',
    button('What does Rd7 mean?'),
    { width: 567, y: 0.522 },
  )
  await click('What does Rd7 mean?')
  await click('d')
  await panel(
    'coach-symbol',
    'Break down the symbols',
    'Tap a symbol to see it on the board. R means rook, d is the column and 7 is the row.',
    button('d'),
    { width: 574, y: 0.679 },
  )
  await click('More questions')
  await panel(
    'coach-engine',
    'Look one move further',
    'Open the three dots. Ask about threats or choose Show a verified line for a computer check.',
    button('Show a verified line'),
    { width: 626, y: 0.735 },
  )
  await click('More questions')
  await click('Try a move')
  await move('g8h8')
  await shot(
    'coach-return',
    'Experiment, then return',
    'Tap Try a move to experiment. Reset restores the position. Return to study takes you back.',
    button('Restore original position'),
    { width: 619, x: 0.256, y: 0.86 },
  )
}
