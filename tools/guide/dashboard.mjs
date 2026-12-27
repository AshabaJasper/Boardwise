// Use only sample results. No saved games, real device codes or file paths belong in these frames.
const sampleTime = new Date(2026, 3, 11, 12).getTime()

function sampleProgress() {
  const now = sampleTime
  const day = 86_400_000
  const ids = Array.from({ length: 8 }, (_, i) => 'c01-l0' + (i + 1))
  ids.push('bw-board-test', 'c02-l01', 'c02-l02')
  const done = Object.fromEntries(
    ids.map((id, i) => [id, { at: now - (11 - i) * day, independent: i % 4 !== 0 }]),
  )
  const samples = [
    ['fork', '02u0t', 'hinted'],
    ['fork', '01o70', 'independent'],
    ['fork', '0LC8t', 'incorrect'],
    ['fork', '0Fww5', 'independent'],
    ['fork', '03ZLx', 'independent'],
    ['pin', '0NLTN', 'independent'],
    ['pin', '05EXs', 'independent'],
    ['pin', '0BQS5', 'hinted'],
    ['skewer', '0J1zL', 'independent'],
    ['skewer', '0BtUA', 'independent'],
  ]
  const attempts = samples.map(([theme, id, outcome], i) => ({
    kind: 'puzzle',
    themes: [theme],
    id,
    outcome,
    at: now - [6, 5, 5, 3, 2, 2, 2, 1, 1, 0][i] * day - 300_000 * (9 - i),
    due: now + day,
    level: 0,
  }))
  const lab = [
    { length: 2, correct: 2 },
    { length: 2, correct: 1 },
    { length: 3, correct: 2 },
  ]
  const games = ['w', 'b', 'w', 'b'].map((side, i) => ({
    id: 'demo-' + i,
    at: now - (4 - i) * day,
    level: ['Easy', 'Easy', 'Hard', 'Hard'][i],
    mode: i === 3 ? 'cousin' : 'friendly',
    side,
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
    times: [14500, 11800, 13200, 9000],
    result: '0-1',
  }))
  return { started: now - 12 * day, done, attempts, games, lab }
}

export default async function dashboard({ page, open, click, shot, button }) {
  await page.clock.setFixedTime(sampleTime)
  const at = (selector) => page.locator(selector)
  const row = (label) => at('.pr-meter').filter({ hasText: label })
  await page.setViewportSize({ width: 743, height: 900 })
  await open('learn', { guideOpen: true })
  await shot(
    'home-start',
    'Start with one lesson',
    'Start lesson opens the next board. Pick All lessons to choose a different topic.',
    button('Start lesson'),
    { width: 671, x: 0.148, y: 0.728 },
  )
  await page.setViewportSize({ width: 1366, height: 900 })
  await shot(
    'home-warmup',
    'Try a quick warm-up',
    'Tap the number where the piece can go. Here the rook can slide straight up to 2.',
    button('Square 2, b4'),
    { width: 644, x: 0.205, y: 0.326 },
  )
  await click('Square 2, b4')
  await shot(
    'home-next',
    'Follow the winning move',
    'Follow the green line, then tap Next piece. Solve all three to collect three stars.',
    button('Next piece'),
    { width: 644, x: 0.582, y: 0.746 },
  )
  await shot(
    'home-tools',
    'Find another activity',
    'All tools lists every activity. To return, tap Boardwise. On phones, open More first.',
    button('All tools'),
    { width: 558, x: 0.809, y: 0.145 },
  )

  const { attempts } = sampleProgress()
  await page.setViewportSize({ width: 1220, height: 900 })
  await open('today', {
    started: sampleTime,
    gameDay: 6,
    attempts: attempts.slice(0, 2).map((a) => ({ ...a, due: sampleTime - 60_000 })),
  })
  await shot(
    'today-continue',
    'Pick up your lesson',
    'Tap Continue learning to pick up your lesson. The strip tracks your chapter.',
    button('Continue learning'),
    { width: 690, x: 0.21, y: 0.78 },
  )
  await shot(
    'today-plan',
    'Set your practice time',
    'Pick 10, 25 or 45 minutes. The plan splits your time between recall, a lesson and puzzles.',
    button('25 min'),
    { width: 684, x: 0.781, y: 0.133 },
  )
  await shot(
    'today-recall',
    'Bring back an old move',
    'Tap Recall to retry an earlier move. Here, two positions are due for review.',
    at('.today-parts button').filter({ hasText: '2 due' }),
    { width: 684, x: 0.189, y: 0.406 },
  )
  await click('Start routine')
  await shot(
    'today-timer',
    'Keep time as you practise',
    'Tap Start routine for a countdown, then pick a tile. Tap Pause routine for a break.',
    button('Pause routine'),
    { width: 684, x: 0.157, y: 0.656 },
  )
  await click('Pause routine')
  await click('Day 7')
  await shot(
    'today-week',
    'Plan your first week',
    'Tap a day for its activities. On day 7, play a game and review one move that surprised you.',
    button('Day 7'),
    { width: 503, x: 0.864, y: 0.341 },
  )

  await page.setViewportSize({ width: 940, height: 900 })
  await open('today', { games: sampleProgress().games.filter((game) => game.side === 'w') })
  await at('.owl-focus[data-hits="2"]').waitFor()
  await shot(
    'today-focus',
    'Practise a recurring mistake',
    'The gold marks show games with this pattern. Retry my move brings back your turn. Two solo solves complete the focus.',
    button('Retry my move'),
    { width: 898, x: 0.17, y: 0.65 },
  )
  await shot(
    'today-lesson',
    'Train the same skill',
    'Start lesson teaches that idea. Tap Fresh puzzle to test it in another position.',
    button('Start lesson'),
    { width: 898, x: 0.83, y: 0.65 },
  )

  await page.setViewportSize({ width: 1320, height: 1100 })
  await open('progress', sampleProgress())
  await shot(
    'progress-activity',
    'See your practice days',
    'Green shows solo solves. Gold shows other tries. Tap 28 days to look further back.',
    button('28 days'),
    { width: 680, x: 0.902, y: 0.19 },
  )
  await shot(
    'progress-badges',
    'Earn a chapter badge',
    'Finish every lesson in a chapter to earn its badge. Tap Up next to keep going.',
    at('.badge-shelf span').first(),
    { width: 680, x: 0.14, y: 0.696 },
  )
  await shot(
    'progress-solo',
    'Read your puzzle score',
    'Here, 7 of 10 tries were solo solves. Hints, reveals, skips and misses count as tries too.',
    at('.progress-tactics .pr-ring'),
    { width: 576, x: 0.129, y: 0.291 },
  )
  await shot(
    'progress-tactics',
    'Spot a tricky tactic',
    'In Tactics by theme, 3/5 means you solved three fork puzzles on your own in five tries.',
    row(/^Fork/).locator('b'),
    { width: 576, x: 0.838, y: 0.671 },
  )
  await shot(
    'progress-predict',
    'See how far you predicted',
    'Calculation counts your correct decisions before a hint or miss. Here, that’s 3 out of 4.',
    row('2 decisions').locator('b'),
    { width: 680, x: 0.86, y: 0.49 },
  )
  await shot(
    'progress-focus',
    'Choose a skill to practise',
    'Tap Practise Fork to try a puzzle where one piece attacks two targets at once.',
    at('.pr-focus button.primary'),
    { width: 576, x: 0.5, y: 0.62 },
  )
  await at('.progress-scroll').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await shot(
    'progress-game',
    'Replay a finished game',
    'Tap a game under Game record. In Review, try a different move where things went wrong.',
    at('.progress-games button.task').first(),
    { width: 576, x: 0.5, y: 0.742 },
  )

  await page.setViewportSize({ width: 1366, height: 900 })
  await open('settings', { prefs: { lessonSound: true, motion: true, palette: 'walnut' } })
  await shot(
    'settings-pace',
    'Jump into a move',
    'Try Move first to skip the opening question on your turns. You can still predict replies.',
    at('#move-first'),
    { width: 631, x: 0.927, y: 0.247 },
  )
  await shot(
    'settings-board',
    'Make the board your own',
    'Choose your square colours and try Move rook. Appearance switches between light and dark.',
    at('#palette'),
    { width: 642, x: 0.838, y: 0.726 },
  )
  await shot(
    'settings-motion',
    'Keep the highlights',
    'Adjust Text size. Turn on Reduce motion to skip animations and keep highlights.',
    at('#motion'),
    { width: 642, x: 0.918, y: 0.689 },
  )
  await shot(
    'settings-sound',
    'Set your sound level',
    'Turn on lesson or move sounds, raise Volume and tap Test sound to hear the result.',
    button('Test sound'),
    { width: 642, x: 0.86, y: 0.206 },
  )
  await shot(
    'settings-link',
    'Continue on your phone',
    'On your laptop, choose Enable sync, then Pair a phone. On your phone, tap Link this device.',
    at('.sync-panel').getByRole('button', { name: 'Link this device' }),
    { width: 656, x: 0.18, y: 0.664 },
  )
  await shot(
    'settings-backup',
    'Keep a safe copy',
    'Save backup includes games and notes. Preview a backup before replacing your current record.',
    button('Save backup'),
    { width: 660, x: 0.271, y: 0.389 },
  )
  await shot(
    'settings-replay',
    'Replay the introduction',
    'Play the first tutorial again and keep your progress. Quick start takes you to the warm-up.',
    button('Replay introduction'),
    { width: 698, x: 0.263, y: 0.142 },
  )
  // Inspect only the confirmation on this empty, isolated profile.
  await click('Clear learning data')
  await at('.settings-grid').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await shot(
    'settings-reset',
    'Reset your profile safely',
    'Clear learning data asks first. Save a copy before you erase this profile and unlink it.',
    button('Save a copy first'),
    { width: 675, x: 0.225, y: 0.86 },
  )
  await click('Cancel')
}
