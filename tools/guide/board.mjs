export default async function board({ page, open, click, button, shot }) {
  const square = (s) => page.locator('[data-square="' + s + '"]')
  await open('review')
  await shot(
    'board-where',
    'Find a square',
    'Letters name columns. Numbers name rows. Follow column b to row 2 to find b2.',
    square('b2'),
    { width: 498, x: 0.32, y: 0.5 },
  )
  await shot(
    'board-turn',
    'Whose move is it?',
    'Look above the board for White to move or Black to move. Flipping the board only changes your view.',
    page.locator('.turn-display'),
    { width: 630, x: 0.22, y: 0.2 },
  )
  await square('e2').click()
  await shot(
    'board-move',
    'Move a piece',
    'Tap the pawn on e2, then a dot such as e4. You can also drag the piece there.',
    square('e4'),
    { width: 690, x: 0.56, y: 0.22 },
  )
  await square('e2').click()
  await click('Draw an arrow')
  const from = await square('e2').boundingBox(),
    to = await square('e4').boundingBox()
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
  await page.mouse.up()
  await page.mouse.move(0, 0)
  await shot(
    'board-draw',
    'Draw a plan in Review',
    'Right-drag on a computer. On a phone, tap Draw and drag. Repeat to erase. Turn Draw off to move.',
    button('Draw an arrow'),
    { width: 706, x: 0.74, y: 0.16 },
  )
  await open('review')
  await click('Type a move')
  await page.getByLabel('Notation', { exact: true }).fill('e2e4')
  await shot(
    'board-keyboard',
    'Type a move',
    'Choose Keyboard. Type the start and end squares, like e2e4, then choose Play move.',
    page.getByLabel('Notation', { exact: true }),
    { width: 675, x: 0.4, y: 0.87 },
  )
  await click('Play move')
  await shot(
    'board-replay',
    'Watch the last move',
    'Watch replays the last move in Review. The turn label tells you who plays next.',
    button('Watch last move'),
    { width: 690, x: 0.38, y: 0.16 },
  )
  await click('Flip board')
  await shot(
    'board-flip',
    'See the other side',
    'Flip puts the other colour at the bottom. The squares keep their names. Flip again to switch back.',
    button('Flip board'),
    { width: 678, x: 0.5, y: 0.16 },
  )
  await click('Show opponent attacks')
  await shot(
    'board-danger',
    'Check for danger',
    'Attacks marks squares the other side controls. Try it before moving your king.',
    button('Show opponent attacks'),
    { width: 708, x: 0.62, y: 0.16 },
  )
}
