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
  const initialViewBox = (await map.getAttribute('viewBox'))!
  const center = (await marker.boundingBox())!
  const x = center.x + center.width / 2,
    y = center.y + center.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 24, y + 10, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await focus.boundingBox())!.x).toBeLessThan(after.x - 50)
  // The map freezes its projection during the drag. This gesture extends
  // the visible area beyond the tree, so wait for the new projection.
  await expect(map).not.toHaveAttribute('viewBox', initialViewBox)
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

test('la barre flotte sur la vue sans recouvrir la mini-carte ni le cadrage global', async ({
  page,
}) => {
  for (const width of [1280, 980, 390]) {
    await page.setViewportSize({ width, height: 820 })
    await page.getByRole('button', { name: 'Tout voir', exact: true }).click()
    const tools = (await page.locator('.tools').boundingBox())!
    const map = (await page.locator('tree-minimap').boundingBox())!
    const view = (await page.locator('.view').boundingBox())!
    expect(tools.y + tools.height).toBeLessThan(view.y + view.height)
    expect(map.x >= tools.x + tools.width || map.y + map.height <= tools.y).toBe(true)
    await expect
      .poll(async () => {
        const paper = (await page.locator('.paper').boundingBox())!
        return paper.y + paper.height
      })
      .toBeLessThan(tools.y)
  }
})

for (const width of [1280, 390]) {
  test('commandes flottantes et filtres à ' + width + ' px', async ({ page }) => {
    await page.setViewportSize({ width, height: 820 })
    await page.getByText('Avec cousins', { exact: true }).click()
    const summary = page.locator('.filters summary')
    const panel = page.locator('.filters .panel')
    const levels = panel.getByLabel('Générations')
    await summary.click()
    await levels.selectOption('1')
    await panel.getByLabel('Branches latérales').selectOption('2')
    await expect(summary.locator('b')).toHaveText('2')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(summary).toBeFocused()
    await summary.click()
    await expect(levels).toHaveValue('1')
    await page.getByText('Réinitialiser les filtres').click()
    await expect(levels).toHaveValue('0')
    await expect(summary.locator('b')).toHaveCount(0)
    await page.getByRole('button', { name: 'Tout voir', exact: true }).click()
    await expect(panel).toBeHidden()
    const top = (await page.locator('.top-controls').boundingBox())!
    const view = (await page.locator('.view').boundingBox())!
    expect(top.y).toBe(view.y)
    await expect
      .poll(async () => (await page.locator('.paper').boundingBox())!.y)
      .toBeGreaterThan(top.y + top.height)
    await page.getByRole('button', { name: 'Voir la fiche', exact: true }).click()
    await expect(page.locator('dialog[open]')).toBeVisible()
  })
}

test('la fratrie se lit de gauche à droite après import GEDCOM', async ({ page }) => {
  const people = ['Parent', 'Cadet', 'Aine', 'Milieu']
  const dates = ['', '1998', '1988', '1992']
  const records = people.map(
    (name, i) =>
      '0 @I' + i + '@ INDI\n1 NAME ' + name + (dates[i] ? '\n1 BIRT\n2 DATE ' + dates[i] : ''),
  )
  records.push('0 @F@ FAM\n1 HUSB @I0@\n1 CHIL @I1@\n1 CHIL @I2@\n1 CHIL @I3@')
  page.once('dialog', (dialog) => dialog.accept())
  await page.locator('header input[type=file]').setInputFiles({
    name: 'ordre.ged',
    mimeType: 'text/plain',
    buffer: Buffer.from(records.join('\n')),
  })
  await page.locator('.apply').click()
  for (const mode of ['Proches', 'Avec cousins']) {
    const button = page.getByText(mode, { exact: true })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.card.chosen')).toContainText('Parent')
    const cards = page.locator('.card:not(.chosen)')
    await expect(cards).toHaveCount(3)
    const order = await cards.evaluateAll((nodes) =>
      nodes
        .sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
        .map((n) => n.querySelector('b')?.textContent?.trim()),
    )
    expect(order).toEqual(['Aine', 'Milieu', 'Cadet'])
  }
})

test('un badge mène à la seconde occurrence puis à la même fiche', async ({ page }) => {
  const people = [
    ['Alex', [2, 3]],
    ['Blanche', [4]],
    ['Charles', [4]],
    ['Dominique', []],
  ].map(([name, parents], i) => ({
    id: String(i + 1),
    name,
    parents: (parents as number[]).map(String),
    partners: [],
    birth: '',
    place: '',
    death: '',
  }))
  page.once('dialog', (dialog) => dialog.accept())
  await page.locator('header input[type=file]').setInputFiles({
    name: 'implexe.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(people)),
  })
  await page.locator('.apply').click()
  await page.getByText('Ancêtres', { exact: true }).click()
  const copies = page.locator('.card').filter({ hasText: 'Dominique' })
  const badges = page.locator('.occurrence')
  await expect(copies).toHaveCount(2)
  await expect(badges).toHaveText(['×2', '×2'])
  await expect(page.locator('.bar small')).toContainText('4 sur 4')
  await page.locator('.card').filter({ hasText: 'Blanche' }).hover()
  await expect(page.locator('.card.faded').filter({ hasText: 'Dominique' })).toHaveCount(1)
  await expect(page.locator('svg .lineage')).toHaveCount(1)
  await badges.first().hover()
  await expect(page.locator('.card.repeated')).toHaveCount(2)
  await badges.first().click()
  const view = (await page.locator('.view').boundingBox())!
  await expect
    .poll(async () => {
      const r = (await copies.last().boundingBox())!
      return Math.abs(r.x + r.width / 2 - view.x - view.width / 2)
    })
    .toBeLessThan(1)
  await copies.last().click()
  await expect(page.locator('dialog[open]')).toContainText('Dominique')
  await page.keyboard.press('Escape')
  await page.locator('.filters summary').click()
  await page.getByLabel('Ancêtres communs').selectOption('group')
  await expect(badges).toHaveCount(0)
  await expect(copies).toHaveCount(1)
  await page.getByText('Réinitialiser les filtres').click()
  await expect(badges).toHaveCount(2)
})

test('la frise suit les naissances et restaure les générations', async ({ page }) => {
  const toggle = page.getByRole('button', { name: 'Frise', exact: true })
  const card = (name: string) => page.locator('.card').filter({ hasText: name })
  const top = (name: string) => card(name).evaluate((el) => parseFloat(el.style.top))
  const width = () => page.locator('.paper').evaluate((el) => el.style.width)
  const before = await width()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  expect(await width()).toBe(before)
  expect((await top('Jules')) - (await top('Louise'))).toEqual(36)
  expect((await top('Alice')) - (await top('Louise'))).toEqual(84)
  await card('Camille').hover()
  await expect(page.locator('.year.active').filter({ hasText: '1986' })).toBeVisible()
  await page.mouse.move(5, 5)
  await page.getByRole('button', { name: 'Tout voir', exact: true }).click()
  await expect(
    page.locator('.year').filter({ hasText: String(new Date().getFullYear()) }),
  ).toBeVisible()
  await page.getByTitle('Afficher la mini-carte').click()
  await expect(page.locator('.map')).toBeVisible()
  await toggle.click()
  await expect(page.locator('.year')).toHaveCount(0)
  expect(await top('Jules')).toBe(await top('Alice'))
})

test('le petit arbre révèle les parents du conjoint sans ouvrir sa fiche', async ({ page }) => {
  const branch = page.getByRole('button', { name: /Voir l’arbre de Gabriel Laurent/ })
  await expect(branch).toHaveCount(0)
  await page.getByText('Avec cousins', { exact: true }).click()
  await page.getByText('Frise', { exact: true }).click()
  await expect(branch).toHaveAttribute('title', /2 proches/)
  await expect(page.locator('.branch')).toHaveCount(1)
  await expect(page.locator('.card').filter({ hasText: 'Henri' })).toHaveCount(0)
  await branch.click()
  await expect(page.locator('.card.chosen')).toContainText('Gabriel')
  await expect(page.locator('.card').filter({ hasText: 'Henri' })).toBeVisible()
  await expect(branch).toHaveCount(0)
  await expect(page.getByText('Frise', { exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

test('le raccourci montre aussi les enfants absents de la vue Ancêtres', async ({ page }) => {
  await page.getByText('Ancêtres', { exact: true }).click()
  await page.getByRole('button', { name: /Voir l’arbre de Alain Moreau/ }).click()
  await expect(page.locator('.card.chosen')).toContainText('Alain')
  await expect(page.locator('.card').filter({ hasText: 'Hugo' })).toBeVisible()
  await page.locator('.card.chosen').click()
  await expect(page.locator('dialog[open]')).toBeVisible()
})

test('le style des liaisons suit la vue et reste en mémoire', async ({ page }) => {
  const settings = page.locator('.brush')
  const paths = page.locator('.paper g path:last-of-type')
  const outline = () =>
    paths.evaluateAll((items) => items.map((p) => p.getAttribute('d')).join(' '))
  const focus = page.locator('.card.chosen')
  const before = await focus.boundingBox()
  await expect.poll(outline).toContain(' C')
  await settings.click()
  await page.getByRole('button', { name: 'Angles droits' }).click()
  await page.getByLabel('Mémoriser sur cet appareil').check()
  await expect.poll(outline).toMatch(/ H/)
  await expect.poll(outline).not.toMatch(/[CL]/)
  expect(await focus.boundingBox()).toEqual(before)
  await page.keyboard.press('Escape')
  await page.getByText('Avec cousins', { exact: true }).click()
  await page.getByText('Frise', { exact: true }).click()
  await expect(page.locator('.year').first()).toBeVisible()
  await expect.poll(outline).not.toMatch(/[CL]/)
  await page.getByTitle('Afficher la mini-carte').click()
  await expect(page.locator('.map path')).toHaveAttribute('d', / H/)
  await expect(page.locator('.map path')).not.toHaveAttribute('d', /[CL]/)
  await page.reload()
  await page.locator('header input[type=file]').setInputFiles('tests/fixtures/family.json')
  await page.locator('.apply').click()
  await settings.click()
  await expect(page.getByRole('button', { name: 'Angles droits' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Courbes' }).click()
  await expect.poll(outline).toContain(' C')
})

test('le pinceau change la présentation et rétablit le style initial', async ({ page }) => {
  const brush = page.locator('.brush')
  const panel = page.locator('#appearance')
  const card = page.locator('.card.chosen')
  const size = async () => (await card.boundingBox())!.width
  const width = await size()
  await expect(panel).toBeHidden()
  await expect(page.locator('.filters')).toHaveCount(0)
  await brush.click()
  await panel.getByText('Grande', { exact: true }).click()
  await expect.poll(size).toBeGreaterThan(width)
  await panel.getByText('Compacte', { exact: true }).click()
  await expect.poll(size).toBeLessThan(width)
  await panel.getByLabel('Lieux').check()
  await panel.getByLabel('Dates').uncheck()
  await panel.getByLabel('Noms', { exact: true }).uncheck()
  await expect(card).toContainText('Lyon')
  await expect(card).not.toContainText('1986')
  await expect(card.locator('.surname')).toHaveCount(0)
  for (const label of ['Symboles', 'Liseré', 'Forme des cartes', 'Forme des avatars'])
    await panel.getByLabel(label).check()
  await panel.locator('select').selectOption({ label: 'Personnalisée' })
  await panel.getByLabel('Femme', { exact: true }).fill('#334455')
  await expect
    .poll(() => card.evaluate((el) => getComputedStyle(el, '::before').backgroundColor))
    .toBe('rgb(51, 68, 85)')
  await panel.getByLabel('Couleurs', { exact: true }).check()
  await expect(card.locator('i')).toHaveCSS('background-color', 'rgb(51, 68, 85)')
  await expect(card.locator('.sex-symbol')).toContainText('♀')
  await panel.getByText('Quadrillé', { exact: true }).click()
  await expect(page.locator('[familyTree]')).toHaveAttribute('data-background', 'Quadrillé')
  await page.emulateMedia({ colorScheme: 'dark' })
  await panel.getByText('Automatique', { exact: true }).click()
  await expect(page.locator('app-root')).toHaveClass(/dark/)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('app-root')).not.toHaveClass(/dark/)
  await panel.getByText('Sombre', { exact: true }).click()
  await expect(page.locator('app-root')).toHaveClass(/dark/)
  await panel.getByText('Style d’origine').click()
  await expect(page.locator('app-root')).not.toHaveClass(/dark/)
  await expect(card).toContainText('1986')
  await expect(card.locator('.sex-symbol')).toHaveCount(0)
  await expect.poll(size).toEqual(width)
  await panel.getByText('Terminé').click()
  await expect(panel).toBeHidden()
})

test('le portrait du journal remplace les initiales à la demande', async ({ page }) => {
  const card = page.locator('.card.chosen')
  const image = await card.screenshot()
  await card.click()
  await page.locator('dialog .add').click()
  await page.locator('[formcontrolname=category]').selectOption('other')
  await page.locator('[formcontrolname=title]').fill('Portrait')
  await page
    .locator('event-editor input[type=file]')
    .setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: image })
  await page.locator('event-editor button[type=submit]').click()
  await expect(page.locator('event-editor')).toHaveCount(0)
  await page.locator('dialog .close').click()
  await expect(card.locator('img')).toHaveCount(0)
  await page.locator('.brush').click()
  await page.getByLabel('Photos', { exact: true }).check()
  await expect
    .poll(() =>
      card.locator('img').evaluateAll((imgs) => (imgs[0] as HTMLImageElement)?.naturalWidth ?? 0),
    )
    .toBeGreaterThan(0)
  await page.getByLabel('Photos', { exact: true }).uncheck()
  await expect(card.locator('img')).toHaveCount(0)
})

test('sur mobile le style reste temporaire sans mémorisation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 })
  const brush = page.locator('.brush')
  await brush.click()
  await page.getByRole('button', { name: 'Sombre', exact: true }).click()
  await expect(page.locator('app-root')).toHaveClass(/dark/)
  await page.getByText('Terminé', { exact: true }).click()
  await expect(brush).toBeInViewport()
  await page.reload()
  await expect(page.locator('app-root')).not.toHaveClass(/dark/)
})
