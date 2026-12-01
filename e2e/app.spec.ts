import { expect, test, type Page } from '@playwright/test'

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/screens/${test.info().project.name}-${name}.png` })

async function open(page: Page) {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('canvas')).toBeVisible()
}

async function toBuild(page: Page) {
  await page.getByTestId('skip').click()
  await expect(page.getByTestId('score')).toBeVisible()
}

async function ensureEditor(page: Page) {
  const expand = page.getByRole('button', { name: 'Expand formula editor' })
  if (await expand.isVisible()) await expand.click()
}

test('closed bottle: twist hint and label', async ({ page }) => {
  await open(page)
  await expect(page.getByText('Drag or flick to twist open')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('split')
  await page.waitForTimeout(1200)
  await shot(page, '1-closed')
})

test('twisting the cap 720 degrees opens the bottle (keyboard path)', async ({ page }) => {
  await open(page)
  const zone = page.getByTestId('twist-zone')
  await zone.focus()
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight')
  await expect(zone).toHaveAttribute('aria-valuenow', '630')
  await page.keyboard.press('ArrowRight')
  // software-rendered WebGL is slow and GSAP lag-smoothing stretches the timeline; real GPUs take ~2.5 s
  await expect(page.getByTestId('score')).toBeVisible({ timeout: 45_000 })
})

test('pointer drag twists the cap', async ({ page }) => {
  await open(page)
  const box = (await page.getByTestId('twist-zone').boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + 40, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 240, y, { steps: 10 })
  await page.mouse.up()
  const v = Number(await page.getByTestId('twist-zone').getAttribute('aria-valuenow'))
  expect(v).toBeGreaterThan(150)
})

test('build: rules engine drives score, alerts and tiles', async ({ page }) => {
  await open(page)
  await toBuild(page)
  // starter formula: calcium + iron warning only
  await expect(page.getByTestId('score')).toContainText('90')
  await page.waitForTimeout(1500)
  await shot(page, '2-build')

  await ensureEditor(page)
  await page.getByRole('button', { name: 'Add ingredient' }).first().click()
  await page.getByTestId('add-5htp').click()
  await page.getByRole('button', { name: 'Add ingredient' }).first().click()
  await page.getByTestId('add-st-johns-wort').click()
  await expect(page.getByTestId('tile-st-johns-wort')).toBeVisible()
  // 90 - 30 (pair error) - 10 - 10 (single warnings) - 30 (capacity: 1,250 mg)
  await expect(page.getByTestId('score')).toContainText('10')
  await expect(page.getByText('5-HTP + St. John\'s Wort').first()).toBeAttached()

  // every slider has a text input twin
  const n = page.getByLabel("St. John's Wort dose in mg")
  await n.fill('0')
  await n.press('Enter')
  await expect(page.getByText('Serotonin syndrome risk', { exact: false }).first()).not.toBeAttached()
})

test('capacity overflow shows the split-capsule fix', async ({ page }) => {
  await open(page)
  await toBuild(page)
  await ensureEditor(page)
  const ca = page.getByLabel('Calcium dose in mg')
  await ca.fill('400')
  await ca.press('Enter')
  await expect(page.getByText('Split into 2 capsules/day.').first()).toBeAttached()
  await page.waitForTimeout(1200)
  await shot(page, '3-overflow')

  // one-tap fix: 2 capsules/day clears the capacity error and the routine follows
  await page.getByTestId('use-capsules').first().click()
  await expect(page.getByTestId('capsules').first()).toHaveText('2')
  await expect(page.getByText('Split into 2 capsules/day.')).toHaveCount(0)
  await expect(page.getByTestId('routine').first()).toContainText('Take 2 capsules with breakfast')
})

test('routine explains timing, and creatine asks for more capsules', async ({ page }) => {
  await open(page)
  await toBuild(page)
  await ensureEditor(page)
  const routine = page.getByTestId('routine').first()
  await expect(routine).toContainText('Take 1 capsule with breakfast')
  await expect(routine).toContainText('Bone health')
  await page.getByRole('button', { name: 'Add ingredient' }).first().click()
  await page.getByTestId('add-creatine').click()
  await expect(page.getByText('Split into 4 capsules/day.').first()).toBeAttached()
  await page.getByTestId('use-capsules').first().click()
  await expect(page.getByTestId('capsules').first()).toHaveText('4')
  await expect(routine).toContainText('Strength & training')
  await page.getByRole('button', { name: 'More capsules per day' }).first().click()
  await expect(page.getByTestId('capsules').first()).toHaveText('5')
  await page.waitForTimeout(1200)
  await shot(page, '6-routine')
})

test('explode, customize and bottle it', async ({ page }) => {
  await open(page)
  await toBuild(page)
  await ensureEditor(page)
  await page.getByTestId('explode').first().click()
  await page.waitForTimeout(1200)
  await shot(page, '4-exploded')
  await page.getByTestId('explode').first().click()

  const imprint = page.getByTestId('imprint').first()
  await imprint.fill('dg!xyz')
  await expect(imprint).toHaveValue('DGXY')
  await page.getByTestId('name').first().fill('Daniel')
  await page.getByRole('button', { name: /Cap colour #2B4C7E/i }).first().click()

  await page.getByTestId('bottle-it').first().click()
  await expect(page.getByText('is sealed.')).toBeVisible({ timeout: 45_000 })
  await page.waitForTimeout(1500)
  await shot(page, '5-sealed')
})

test('reduced motion jumps straight to the end of each sequence', async ({ browser }, info) => {
  const ctx = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await open(page)
  // twist all the way with the keyboard: no skip, so only reduced motion can make this instant
  await page.getByTestId('twist-zone').focus()
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('score')).toBeVisible({ timeout: 3_000 })
  await ctx.close()
})

test('footer disclaimer is always present', async ({ page }) => {
  await open(page)
  await expect(page.getByText('Educational tool, not medical advice. Talk to a doctor or pharmacist.').first()).toBeAttached()
})

test('logo returns to the closed bottle, keeps the formula, and is not selectable', async ({ page }) => {
  await open(page)
  await toBuild(page)
  const brand = page.getByTestId('home')
  expect(await brand.evaluate((el) => getComputedStyle(el).userSelect)).toBe('none')
  await brand.click()
  await expect(page.getByText('Drag or flick to twist open')).toBeVisible()
  await expect(page.getByTestId('twist-zone')).toHaveAttribute('aria-valuenow', '0')
  // formula survives the trip home
  await page.getByTestId('skip').click()
  await expect(page.getByTestId('score')).toContainText('90')
})

test('Fix fills an under-full capsule to 100% without new warnings', async ({ page }) => {
  await open(page)
  await toBuild(page)
  await ensureEditor(page)
  await expect(page.getByTestId('score').first()).toContainText('90')
  await page.getByTestId('fix').first().click()
  await expect(page.getByText('mg of room')).toHaveCount(0)
  await expect(page.getByTestId('score').first()).toContainText('90') // no new problems
  // calcium and iron are in an active warning, so Fix leaves them alone
  expect(Number(await page.getByLabel('Calcium dose in mg').first().inputValue())).toBe(200)
  expect(Number(await page.getByLabel('Iron dose in mg').first().inputValue())).toBe(18)
})

test('Fix trims an over-full capsule to fit exactly', async ({ page }) => {
  await open(page)
  await toBuild(page)
  await ensureEditor(page)
  const ca = page.getByLabel('Calcium dose in mg').first()
  await ca.fill('400')
  await ca.press('Enter')
  await expect(page.getByText('Split into 2 capsules/day.').first()).toBeAttached()
  await page.getByTestId('fix').first().click()
  await expect(page.getByText('Split into 2 capsules/day.')).toHaveCount(0)
  await expect(page.getByTestId('capsules').first()).toHaveText('1')
})

test('every check links its source', async ({ page }) => {
  await open(page)
  await toBuild(page)
  await ensureEditor(page)
  const links = page.locator('.checks .src')
  expect(await links.count()).toBeGreaterThanOrEqual(3)
  for (const href of await links.evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))) expect(href).toMatch(/^https:\/\//)
})
