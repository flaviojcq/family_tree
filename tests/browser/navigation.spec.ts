import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'

test.beforeEach(async ({ page }) => {
  await page.goto(pathToFileURL('dist/Racines.html').href)
  await page.locator('header input[type=file]').setInputFiles('tests/fixtures/family.json')
  await page.locator('.apply').click()
  await page.getByText('Recentrer').click()
  await expect(page.locator('.tools')).toContainText('100 %')
})

test('déplacement libre depuis une fiche et retour au centre', async ({ page }) => {
  const focus = page.locator('.card.chosen')
  const start = (await focus.boundingBox())!
  const frame = page.locator('.map .window')
  const before = Number(await frame.getAttribute('x'))
  await page.mouse.move(start.x + 90, start.y + 70)
  await page.mouse.down()
  await page.mouse.move(start.x + 330, start.y + 190, { steps: 6 })
  await page.mouse.up()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect.poll(async () => Number(await frame.getAttribute('x'))).toBeCloseTo(before - 240, 0)
  await page.getByText('Recentrer').click()
  await expect.poll(async () => (await focus.boundingBox())!.x).toBeCloseTo(start.x, 0)
})

test('zoom sous le pointeur, navigation et réduction de la mini-carte', async ({ page }) => {
  const focus = page.locator('.card.chosen')
  const start = (await focus.boundingBox())!
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.wheel(0, -150)
  await expect.poll(async () => (await focus.boundingBox())!.width).toBeGreaterThan(start.width)
  const after = (await focus.boundingBox())!
  expect(after.x + after.width / 2).toBeCloseTo(start.x + start.width / 2, 0)
  const map = page.locator('.map')
  const marker = map.locator('circle')
  const center = (await marker.boundingBox())!
  const x = center.x + center.width / 2,
    y = center.y + center.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 24, y + 10, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await focus.boundingBox())!.x).toBeLessThan(after.x - 50)
  const pos = (await marker.boundingBox())!
  await page.mouse.click(pos.x + pos.width / 2, pos.y + pos.height / 2)
  await expect.poll(async () => Math.abs((await focus.boundingBox())!.x - after.x)).toBeLessThan(12)
  await page.getByTitle('Masquer la mini-carte').click()
  await expect(map).toBeHidden()
  await page.getByTitle('Afficher la mini-carte').click()
  await page.getByText('Avec cousins', { exact: true }).click()
  await expect(page.locator('.card')).toHaveCount(10)
  await expect(map.locator('rect:not(.window)')).toHaveCount(10)
})

test('vue globale et navigation sur 714 fiches fictives', async ({ page }) => {
  const people = Array.from({ length: 714 }, (_, i) => ({
    id: String(i),
    name: 'Personne ' + i,
    parents: i ? [String(Math.floor((i - 1) / 2))] : [],
    partners: [],
    birth: '',
    place: '',
    death: '',
  }))
  page.once('dialog', (dialog) => dialog.accept())
  await page.locator('header input[type=file]').setInputFiles({
    name: 'grand.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(people)),
  })
  await page.locator('.apply').click()
  await page.getByText('Avec cousins', { exact: true }).click()
  await expect(page.locator('.map rect:not(.window)')).toHaveCount(714)
  await page.getByText('Tout voir').click()
  const view = (await page.locator('.view').boundingBox())!
  const paper = page.locator('.paper')
  await expect.poll(async () => (await paper.boundingBox())!.width).toBeLessThanOrEqual(view.width)
  expect((await paper.boundingBox())!.height).toBeLessThanOrEqual(view.height)
  await page.getByText('Recentrer').click()
  await expect(page.locator('.tools')).toContainText('100 %')
  const frame = page.locator('.map .window')
  const x = Number(await frame.getAttribute('x'))
  await page.locator('.view').press('ArrowRight')
  await expect.poll(async () => Number(await frame.getAttribute('x'))).toBeCloseTo(x + 80, 0)
})
