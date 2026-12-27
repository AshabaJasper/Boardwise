// Real offline Stockfish and the app's normal saved-game path, in a disposable install.
import assert from 'node:assert/strict'
import { Chess, DEFAULT_POSITION, SQUARES } from 'chess.js'
import { chromium, devices, webkit } from 'playwright'

const base = new URL(process.argv[2] || 'http://127.0.0.1:4178/Boardwise/')

function replay(fen, moves) {
  const board = new Chess(fen)
  for (const move of moves) board.move(move)
  return board
}

function fixture(side) {
  // The second game starts on Black's second turn, not White's first.
  const white = side === 'w'
  const fen = white ? DEFAULT_POSITION : replay(DEFAULT_POSITION, ['e2e4', 'f7f6', 'd2d4']).fen()
  const moves = white ? ['f2f3', 'e7e5', 'g2g4', 'd8h4'] : ['g7g5', 'd1h5']
  assert(replay(fen, moves).isCheckmate())
  const before = moves.slice(0, -2)
  const game = {
    id: 'review-' + side,
    at: Date.now(),
    fen,
    moves,
    times: moves.map(() => 1300),
    base: 0,
    inc: 0,
    side,
    mode: 'friendly',
    level: 'Easy',
    autoFlip: false,
    reason: 'Checkmate',
    result: white ? '0-1' : '1-0',
  }
  const key = before.join(' ')
  const review = {
    id: game.id,
    title: 'My annotated game',
    fen,
    lines: [moves, [...before, white ? 'g2g3' : 'g7g6']],
    line: 0,
    cursor: 0,
    notes: { [key]: 'Watch the diagonal.' },
    arrows: { [key]: [white ? 'a2a3' : 'a7a6'] },
    tags: { Result: game.result },
    side,
  }
  return { game, review, before }
}

async function verify(type, phone, compact = false) {
  const browser = await type.launch()
  const page = await browser.newPage(
    compact
      ? { ...devices['iPhone SE'], viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' }
      : phone
        ? { ...devices['iPhone 14'], reducedMotion: 'reduce' }
        : { viewport: { width: 1366, height: 768 } },
  )
  const errors = []
  page.setDefaultTimeout(20000)
  page.on('pageerror', (error) => errors.push(error.message))
  const tap = (el) => (phone ? el.tap() : el.click())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => tap(button(name))
  const phase = (name) => page.locator('.owl-review[data-phase="' + name + '"]').waitFor()
  const arrows = () =>
    page.locator('.board .route[data-move]').evaluateAll((nodes) => nodes.map((el) => el.dataset.move))
  const move = async (uci) => {
    for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) await tap(page.locator('[data-square="' + sq + '"]'))
  }
  const load = () => page.evaluate(() => window.bw.load())
  async function seed(side) {
    const { game, review, before } = fixture(side)
    const profile = await load()
    const data = {
      ...profile,
      ...(compact && { prefs: { ...profile.prefs, dark: true, size: 130 } }),
      page: 'play',
      guideOpen: false,
      guideSeen: true,
      game,
      games: [game],
      review,
      reviewStart: null,
      reviews: [],
    }
    await page.evaluate((p) => window.bw.save(p), data)
    await page.reload()
    await click('Review game')
    await phase('played')
    if (!(await arrows()).includes(game.moves.at(-2))) await click('Move 2')
    return { game, review, before }
  }
  // Compare the board marks with both the owl's tile and the move in the replay.
  async function marked(uci) {
    assert.deepEqual(await arrows(), [uci])
    const from = uci.slice(0, 2),
      to = uci.slice(2, 4)
    assert((await page.locator('.or-move strong').innerText()).endsWith(from + ' → ' + to))
    for (const sq of [from, to]) assert(await page.locator('[data-square="' + sq + '"].hint').isVisible(), sq)
  }
  async function board(fen, moves) {
    const expected = replay(fen, moves)
    const cells = await page
      .locator('[data-square]')
      .evaluateAll((nodes) =>
        Object.fromEntries(
          nodes.map((el) => [
            el.dataset.square,
            el.querySelector('img')?.getAttribute('src')?.split('/').at(-1) ?? null,
          ]),
        ),
      )
    for (const sq of SQUARES) {
      const piece = expected.get(sq)
      assert.equal(
        cells[sq],
        piece ? piece.color + piece.type + '.svg' : null,
        'Wrong piece at ' + sq + ' after ' + moves.join(' '),
      )
    }
  }
  try {
    await page.goto(new URL('?offline=1', base).href)
    await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 90000 })
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.context().setOffline(true)
    await click('Skip intro')
    await page.waitForFunction(async () => (await window.bw.load())?.introSeen)
    const { game, review, before } = await seed('w')
    const fen = game.fen
    await board(fen, before)
    await marked('g2g4')
    await click('See the reply')
    await phase('reply')
    await board(fen, [...before, 'g2g4'])
    await marked('d8h4')
    await click('Watch reply')
    await phase('consequence')
    await board(fen, game.moves)
    assert.deepEqual(await arrows(), ['h4e1'])
    await click('Try again')
    await phase('retry')
    await board(fen, before)
    assert.deepEqual(await arrows(), [])
    await move('g2g4')
    await phase('again')
    await marked('d8h4')
    await board(fen, [...before, 'g2g4'])
    await click('Try again')
    await phase('retry')
    await click('Hint')
    const source = await page.locator('[data-square].hint').first().getAttribute('data-square')
    assert.deepEqual(await arrows(), [])
    await click('Show move')
    const [suggestion] = await arrows()
    assert(suggestion?.startsWith(source))
    assert.notEqual(suggestion, 'g2g4')
    await marked(suggestion)
    if (compact) {
      const workspace = page.locator('.workspace:has(.owl-review)')
      assert.equal(await workspace.evaluate((el) => el.scrollTop), 0, 'Show move brings the board into view')
      await tap(page.locator('[data-square="' + suggestion.slice(0, 2) + '"]'))
      const target = page.locator('[data-square="' + suggestion.slice(2, 4) + '"]')
      // Reproduce tapping a square near the top after scrolling down to read a hint.
      // When the result scrolls back, a second WebKit click could hit Back to moves.
      await target.evaluate((square) => {
        const rect = square.getBoundingClientRect()
        square.closest('.workspace').scrollTop += rect.top + rect.height / 2 - 24
      })
      assert((await workspace.evaluate((el) => el.scrollTop)) > 0)
      await tap(target)
    } else await move(suggestion)
    await phase('solved')
    await board(fen, [...before, suggestion])

    // Accept a different safe move without drawing the old suggestion over the new board.
    await click('Replay move')
    await phase('played')
    assert.deepEqual(await arrows(), ['g2g4'])
    await click('See the reply')
    await phase('reply')
    await click('Try again')
    await phase('retry')
    const alternative = suggestion === 'g2g3' ? 'e2e4' : 'g2g3'
    await move(alternative)
    await phase('solved')
    await board(fen, [...before, alternative])
    await marked(alternative)
    await click('Original')
    await board(fen, before)
    await marked('g2g4')
    await click('Your retry')
    await board(fen, [...before, alternative])
    await marked(alternative)
    assert.deepEqual((await load()).retries, [])
    await click('Save to Puzzles')
    await button('Saved to Puzzles').waitFor()
    assert(await button('Saved to Puzzles').isDisabled())
    await click('Finish review')
    await phase('summary')
    assert.match(await page.locator('.or-summary h2').innerText(), /1 of 1 solved/)
    await click('Review Black')
    await phase('clean')
    await click('Review White')
    await phase('played')
    await click('Back to moves')
    await button('Review with owl').waitFor()
    await page.reload()
    await button('Review with owl').waitFor()
    const saved = await load()
    assert.equal(saved.retries.length, 1)
    assert.equal(saved.retries[0].fen, replay(fen, before).fen())
    assert.deepEqual(saved.retries[0].moves, [alternative])
    assert.deepEqual(saved.game, game)
    assert.deepEqual(saved.games, [game])
    for (const key of ['id', 'lines', 'notes', 'arrows', 'tags'])
      assert.deepEqual(saved.review[key], review[key], key)
    if (!phone) {
      const mirror = await seed('b')
      assert.equal(await page.locator('[data-square]').first().getAttribute('data-square'), 'h1')
      await board(mirror.game.fen, [])
      await marked('g7g5')
      await click('See the reply')
      await phase('reply')
      await board(mirror.game.fen, ['g7g5'])
      await marked('d1h5')
      await click('Review White')
      await phase('clean')
      const praise = await arrows()
      assert.deepEqual(praise, (await page.locator('.or-move').count()) ? ['d1h5'] : [])
      await click('Back to moves')
      await click('Review with owl')
      await phase('played')
      assert.deepEqual(await arrows(), ['g7g5'])
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      type.name() + (compact ? ' 320px at 130% text' : ''),
      'offline game review, replay, arrows, alternate moves, puzzle bookmark and preserved game',
    )
  } catch (error) {
    console.error(type.name(), errors, (await page.locator('main').innerText()).slice(-630))
    throw error
  } finally {
    await browser.close()
  }
}

await verify(chromium, false)
await verify(webkit, true)
await verify(webkit, true, true)
