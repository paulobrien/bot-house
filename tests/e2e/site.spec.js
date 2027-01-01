import { readFileSync, statSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.goto('/')
  await expect(page.locator('#loading')).toBeHidden()
})

async function openRooms(page) {
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.getByRole('button', { name: 'Your own rooms' }).click()
  return page.getByRole('dialog', { name: 'Your own rooms' })
}

test('has nothing seriously wrong for people who use assistive technology', async ({ page }) => {
  const serious = async () => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    return violations
      .filter(({ impact }) => impact === 'serious' || impact === 'critical')
      .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' ')}`)
  }
  expect(await serious()).toEqual([])
  await page.getByRole('button', { name: 'Character' }).click()
  expect(await serious()).toEqual([])
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  expect(await serious()).toEqual([])
  await page.getByRole('button', { name: 'Your own rooms' }).click()
  expect(await serious()).toEqual([])
})

test('opens a character with the keyboard, keeps it, and goes back to Jolly', async ({ page }) => {
  await page.getByRole('button', { name: 'Character' }).focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('dialog')
  await expect(panel).toBeVisible()
  await page.locator('#file').setInputFiles('tests/characters/wizard.json')
  await expect(panel.getByText('Everything looks right.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()

  await page.reload()
  await expect(
    page.getByRole('application', { name: 'A small room where Wizard lives' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Character' }).click()
  await page.getByRole('button', { name: 'Go back to Jolly' }).press('Enter')
  await expect(panel.getByText('Jolly is back.')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Save the character' })).toBeFocused()
})

test('keeps how the room is decorated', async ({ page }) => {
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'The room' })
  await panel.getByLabel('Walls').selectOption('Plum')
  await panel.getByLabel('Pet').selectOption('None')
  await panel.getByLabel('Outside').selectOption('Autumn')
  await page.reload()
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await expect(panel.getByLabel('Walls')).toHaveValue('plum')
  await expect(panel.getByLabel('Pet')).toHaveValue('none')
  await expect(panel.getByLabel('Outside')).toHaveValue('autumn')
})

test('reaches what is in the room with the keyboard', async ({ page }) => {
  await page.getByRole('button', { name: 'Room', exact: true }).focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('dialog', { name: 'The room' })
  const lamp = panel.getByRole('button', { name: 'Lamp' })
  const lit = await lamp.getAttribute('aria-pressed')
  await lamp.press('Enter')
  await expect(lamp).toHaveAttribute('aria-pressed', lit === 'true' ? 'false' : 'true')
  await panel.getByRole('button', { name: 'Close the curtains' }).press('Enter')
  await expect(panel.getByRole('button', { name: 'Open the curtains' })).toBeFocused()
  // The room is paused in these tests, and the cat cannot move then.
  await expect(panel.getByRole('button', { name: 'Wake the cat' })).toBeDisabled()
  await panel.getByRole('button', { name: 'Record player' }).press('Enter')
  await expect(panel.getByRole('button', { name: 'Record player' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(panel.getByRole('button', { name: 'Wake the cat' })).toBeEnabled()
})

test('turns and zooms the room with the keyboard, and keeps it', async ({ page }) => {
  // Every press draws the room again, which takes seconds without a graphics card.
  test.slow()
  const view = () => page.evaluate(() => JSON.parse(localStorage.getItem('muse-room'))?.view)
  const room = page.getByRole('application')
  await expect(page.getByText('Arrow keys turn the room.')).toBeHidden()
  await page.keyboard.press('Tab')
  await expect(room).toBeFocused()
  await expect(page.getByText('Arrow keys turn the room.')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('+')
  await expect.poll(async () => (await view())?.round).toBeCloseTo(Math.PI / 4 - 0.1, 2)
  expect((await view()).up).toBeCloseTo(1.2, 2)
  expect((await view()).near).toBeCloseTo(1 / 1.1, 2)
  // It stops at the wall.
  for (let press = 0; press < 12; press++) await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await view()).round).toBeCloseTo(0.12, 2)
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await room.focus()
  await page.keyboard.press('Home')
  await expect.poll(async () => (await view()).round).toBeCloseTo(Math.PI / 4, 2)
  expect((await view()).near).toBe(1)
})

test('turns a paused room by dragging', async ({ page }) => {
  const problems = []
  page.removeAllListeners('pageerror')
  page.on('pageerror', (error) => problems.push(error.message))
  const { x, y, width, height } = await page.locator('#view').boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  for (let step = 1; step < 6; step++)
    await page.mouse.move(x + width / 2 + step * 10, y + height / 2)
  await page.mouse.up()
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muse-room'))?.view?.round))
    .toBeLessThan(0.75)
  expect(problems).toEqual([])
})

test('goes back to the usual if what it kept is no longer a choice', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('muse-room', '{"rug":"gone"}'))
  await page.reload()
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await expect(page.getByLabel('Rug')).toHaveValue('rings')
})

test('refuses a damaged file, and keeps the character it had', async ({ page }) => {
  await page.getByRole('button', { name: 'Character' }).click()
  await page.getByLabel('Paste a character file').fill('{ "skin": undefined }')
  await expect(page.locator('#result')).toContainText('It is not valid JSON.')
  await expect(page.locator('#name')).toHaveText('Jolly')
})

test('gives assistants a prompt, the directions and the checker', async ({ page, request }) => {
  await page.getByRole('button', { name: 'Character' }).click()
  await page.getByRole('button', { name: 'Copy the prompt' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  const prompt = await page.evaluate(() => navigator.clipboard.readText())
  expect(prompt).toContain('/directions.md')
  expect(prompt).not.toContain('{directions}')
  await page.keyboard.press('Escape')
  await openRooms(page)
  await page.getByRole('button', { name: 'Copy it with the directions' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  const rooms = await page.evaluate(() => navigator.clipboard.readText())
  expect(rooms).toContain('# How to make a rooms file')
  expect(rooms).not.toMatch(/\{(directions|things|check|compare)\}/)
  const files = [
    'directions.md',
    'check-character.mjs',
    'rooms.md',
    'check-rooms.mjs',
    'notices.md',
  ]
  for (const file of files) {
    expect((await request.get(`/${file}`)).ok(), file).toBe(true)
  }
})

test('opens rooms, goes from one to another, keeps them, and goes back', async ({ page }) => {
  await expect(page.getByLabel('Which room')).toBeHidden()
  const panel = await openRooms(page)
  await panel.getByRole('button', { name: 'Try a house' }).click()
  await expect(panel.getByText('Study: ready.')).toBeVisible()
  await panel.getByRole('button', { name: 'Close' }).click()
  await page.getByLabel('Which room').selectOption('Kitchen')
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  // The kitchen has a lamp, but no globe or cat.
  await expect(page.getByRole('button', { name: 'lamp' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Spin the globe' })).toBeHidden()
  await expect(page.getByLabel('Walls')).toBeHidden()

  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.getByLabel('Which room')).toBeVisible()
  const again = await openRooms(page)
  await again.getByRole('button', { name: 'Go back to the usual room' }).click()
  await expect(again.getByText('The usual room is back.')).toBeVisible()
  await expect(page.locator('#where-set')).toBeHidden()
})

test('says if the fire is lit, and keeps the keyboard in place as buttons go', async ({ page }) => {
  const panel = await openRooms(page)
  await panel.getByRole('button', { name: 'Try a house' }).press('Enter')
  await expect(panel.getByRole('button', { name: 'Try a house' })).toBeFocused()
  await panel.getByRole('button', { name: 'Close' }).click()
  await page.getByLabel('Which room').selectOption('Living room')
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  const fire = page.getByRole('button', { name: 'Fire' })
  const lit = await fire.getAttribute('aria-pressed')
  await fire.press('Enter')
  await expect(fire).toHaveAttribute('aria-pressed', lit === 'true' ? 'false' : 'true')

  await page.getByRole('button', { name: 'Your own rooms' }).click()
  await panel.getByRole('button', { name: 'Go back to the usual room' }).press('Enter')
  await expect(panel.getByText('The usual room is back.')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Try a house' })).toBeFocused()
})

test('has it walk through the door to another room, and straight back', async ({ page }) => {
  // Each walk takes up to 150 pictures, however slowly they come: about 2 seconds each without a
  // graphics card. Small ones are quicker to draw.
  test.setTimeout(660_000)
  await page.setViewportSize({ width: 480, height: 320 })
  const panel = await openRooms(page)
  await panel.getByRole('button', { name: 'Try a house' }).click()
  await panel.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Play' }).click()
  await page.getByLabel('Which room').selectOption('Kitchen')
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  const globe = page.getByRole('button', { name: 'Spin the globe' })
  await expect(globe).toBeHidden({ timeout: 240_000 })
  // The door is still closing behind it, and has to open again.
  await page.getByLabel('Which room').selectOption('Living room')
  await expect(globe).toBeVisible({ timeout: 360_000 })
})

test('shows the whole house, keeps that, and goes back in to a room', async ({ page }) => {
  // Every press draws all of the rooms again, which takes seconds without a graphics card.
  test.slow()
  const whole = page.getByRole('button', { name: 'Whole house' })
  await expect(whole).toBeHidden()
  const panel = await openRooms(page)
  await panel.getByRole('button', { name: 'Try a house' }).click()
  await panel.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Close-up' }).click()
  await whole.click()
  await expect(whole).toHaveAttribute('aria-pressed', 'true')

  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(whole).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#view').focus()
  for (let i = 0; i < 12; i++) await page.keyboard.press('+')
  await expect(whole).toHaveAttribute('aria-pressed', 'false')
  await whole.click()
  await page.getByRole('button', { name: 'Close-up' }).click()
  await expect(whole).toHaveAttribute('aria-pressed', 'false')
})

test('says what is wrong with a rooms file, and keeps the rooms it had', async ({ page }) => {
  const panel = await openRooms(page)
  await panel
    .getByLabel('Paste a rooms file')
    .fill(
      '```json\n{ "format": "botdeck-home/1", "rooms": [{ "name": "A", "things": [{ "is": "bed", "at": [0, 0] }] }] }\n```',
    )
  await expect(panel.locator('#rooms-result')).toContainText('out of the room at the left')
  await expect(page.locator('#where-set')).toBeHidden()
  await expect(panel.getByRole('button', { name: 'Go back to the usual room' })).toBeHidden()
})

test('takes either kind of file in either place, and saves the rooms', async ({ page }) => {
  await page.getByRole('button', { name: 'Character' }).click()
  await page.locator('#file').setInputFiles('tests/homes/bedroom.json')
  const panel = page.getByRole('dialog', { name: 'Your own rooms' })
  await expect(panel).toContainText('Bedroom: ready.')
  const saved = async (button) => {
    const waiting = page.waitForEvent('download')
    await panel.getByRole('button', { name: button }).click()
    return (await waiting).path()
  }
  const file = JSON.parse(readFileSync(await saved('Save the rooms'), 'utf8'))
  expect(file).toEqual(JSON.parse(readFileSync('tests/homes/bedroom.json', 'utf8')))
  expect(statSync(await saved('Save a picture of the rooms')).size).toBeGreaterThan(100_000)
})

test('opens at night with the only bed in another room', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 5, 1, 23, 30))
  await page.evaluate(() => {
    const door = (to) => ({ is: 'door', wall: 'back', at: [1, 0], to })
    const rooms = [
      { name: 'Living', things: [door('Bedroom'), { is: 'armchair', at: [3.5, 0.6] }] },
      { name: 'Bedroom', things: [door('Living'), { is: 'bed', at: [4, 2] }] },
    ]
    const kept = { rooms: { format: 'botdeck-home/1', rooms } }
    localStorage.setItem('muse-room', JSON.stringify(kept))
  })
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.getByLabel('Which room')).toHaveValue('Bedroom')
})

/** How bright each part of the window is, from 0 to 255. */
async function windowOf(page) {
  const picture = await page.screenshot({ clip: { x: 775, y: 150, width: 85, height: 80 } })
  return page.evaluate(async (code) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${code}`)).blob(),
    )
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    return (
      data.reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + value), 0) / (data.length * 0.75)
    )
  }, picture.toString('base64'))
}

for (const [name, hour] of [
  ['midday', 12],
  ['midnight', 0],
])
  test(`opens with the sky of the hour at ${name}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, hour, 30))
    await page.reload()
    await expect(page.locator('#loading')).toBeHidden()
    // Paused, it is drawn once, as it should look.
    const settled = await windowOf(page)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.reload()
    await expect(page.locator('#loading')).toBeHidden()
    expect(Math.abs((await windowOf(page)) - settled)).toBeLessThan(12)
  })

test('shows the next room through an open doorway', async ({ page }) => {
  await page.evaluate(() => {
    const door = (wall, at, to) => ({ is: 'door', wall, at: [at, 0], to, open: true })
    const rooms = [
      { name: 'Here', things: [door('back', 3, 'There'), { is: 'desk', at: [1, 3] }] },
      {
        name: 'There',
        floor: { kind: 'carpet', colour: '#d01010' },
        things: [door('left', 3, 'Here')],
      },
    ]
    const kept = { rooms: { format: 'botdeck-home/1', rooms }, time: 'day', doing: 'work' }
    localStorage.setItem('muse-room', JSON.stringify(kept))
  })
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.getByLabel('Which room')).toHaveValue('Here')
  const picture = await page.locator('#view').screenshot()
  const red = await page.evaluate(async (code) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${code}`)).blob(),
    )
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    let many = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i] > 90 && data[i + 1] < data[i] * 0.45 && data[i + 2] < data[i] * 0.45) many++
    return many
  }, picture.toString('base64'))
  expect(red).toBeGreaterThan(500)
})
