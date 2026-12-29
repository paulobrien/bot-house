import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.goto('/')
  await expect(page.locator('#loading')).toBeHidden()
})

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
  await page.getByRole('button', { name: 'Go back to Jolly' }).click()
  await expect(panel.getByText('Jolly is back.')).toBeVisible()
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
  for (const file of ['/directions.md', '/check-character.mjs', '/notices.md']) {
    expect((await request.get(file)).ok(), file).toBe(true)
  }
})
