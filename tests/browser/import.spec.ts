import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
test('aperçu, annulation et incohérences dans la fiche', async ({ page }) => {
  await page.goto(pathToFileURL('dist/Racines.html').href)
  const upload = () =>
    page.locator('header input[type=file]').setInputFiles({
      name: 'famille.ged',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        '0 @P@ INDI\n1 NAME Ada /Martin/\n1 BIRT\n2 DATE 1900\n1 BIRT\n2 DATE 1901\n1 DEAT\n2 PLAC Dijon\n0 @Q@ INDI\n1 NAME René /Martin/',
      ),
    })
  await upload()
  await page.getByText('Annuler', { exact: true }).click()
  await expect(page.locator('.card')).toHaveCount(0)
  await upload()
  await page.locator('.apply').click()
  await expect(page.locator('.card .warning-icon')).toBeVisible()
  await expect(page.locator('nav .warning-icon')).toBeVisible()
  await expect(page.locator('nav button')).toHaveCount(2)
  await page.locator('.review-filter').click()
  await expect(page.locator('nav button')).toHaveCount(1)
  await page.locator('.card').click()
  await expect(page.locator('.evidence')).toContainText('1900 · 1901')
  await expect(page.locator('life-timeline')).toContainText('Dijon')
})

test("enrichissement d'une archive historique sans perte de sa date", async ({ page }) => {
  await page.goto(pathToFileURL('dist/Racines.html').href)
  const input = page.locator('header input[type=file]')
  const legacy = [
    {
      id: '@P@',
      name: 'Ada Martin',
      birth: '1900',
      death: '',
      place: '',
      parents: [],
      partners: [],
    },
  ]
  await input.setInputFiles({
    name: 'archive.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  })
  await page.locator('.apply').click()
  const source = '0 @P@ INDI\n1 NAME Ada /Martin/\n1 BIRT\n2 DATE 1901\n1 DEAT\n2 PLAC Dijon'
  await input.setInputFiles({
    name: 'archive.ged',
    mimeType: 'text/plain',
    buffer: Buffer.from(source),
  })
  await page.getByText('Enrichir le journal', { exact: true }).click()
  await expect(page.locator('.card')).toContainText('1900')
  await page.locator('.card').click()
  await expect(page.locator('.evidence')).toContainText('1900 · 1901')
  await expect(page.locator('life-timeline')).toContainText('Dijon')
  await page.locator('.close').click()
  const download = page.waitForEvent('download')
  await page.getByText('Source GEDCOM', { exact: true }).click()
  const stream = await (await download).createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  expect(Buffer.concat(chunks).toString('utf8')).toBe(source)
})

test("filtre à zéro et survol limité au trajet d'un seul enfant", async ({ page }) => {
  await page.goto(pathToFileURL('dist/Racines.html').href)
  const source = [
    '0 @A@ INDI',
    '1 NAME Ada',
    '0 @B@ INDI',
    '1 NAME Bob',
    '0 @C@ INDI',
    '1 NAME Claire',
    '0 @D@ INDI',
    '1 NAME Dan',
    '0 @P@ INDI',
    '1 NAME Paul',
    '0 @F@ FAM',
    '1 HUSB @P@',
    '1 CHIL @A@',
    '1 CHIL @B@',
    '1 CHIL @C@',
    '1 CHIL @D@',
  ].join('\n')
  await page
    .locator('header input[type=file]')
    .setInputFiles({ name: 'arbre.ged', mimeType: 'text/plain', buffer: Buffer.from(source) })
  await page.locator('.apply').click()
  const filter = page.locator('.review-filter')
  await expect(filter).toBeVisible()
  await expect(filter).toContainText('À vérifier (0)')
  await expect(filter).toBeDisabled()
  await page.getByText('Avec cousins', { exact: true }).click()
  const parent = page.locator('.card').filter({ hasText: 'Paul' })
  const child = page.locator('.card').filter({ hasText: 'Bob' })
  await child.hover()
  const line = page.locator('svg .lineage path:last-of-type')
  await expect(line).toHaveCount(1)
  const bounds = await line.evaluate((el: SVGPathElement) => {
    const rect = el.getBBox()
    return [rect.x, rect.x + rect.width]
  })
  const xs = await Promise.all(
    [child, parent].map((card) => card.evaluate((el) => parseFloat(el.style.left))),
  )
  xs.sort((a, b) => a - b)
  expect(bounds[0]).toBeCloseTo(xs[0], 1)
  expect(bounds[1]).toBeCloseTo(xs[1], 1)
  await filter.hover()
  await expect(line).toHaveCount(0)
})

test('les conjoints restent visibles sur huit générations de descendants', async ({ page }) => {
  await page.goto(pathToFileURL('dist/Racines.html').href)
  const records = Array.from(
    { length: 17 },
    (_, i) => '0 @I' + i + '@ INDI\n1 NAME Personne /Nom' + i + '/',
  )
  for (let i = 0; i < 8; i++)
    records.push(
      '0 @F' +
        i +
        '@ FAM\n1 HUSB @I' +
        i +
        '@\n1 WIFE @I' +
        (9 + i) +
        '@\n1 CHIL @I' +
        (i + 1) +
        '@',
    )
  await page.locator('header input[type=file]').setInputFiles({
    name: 'test.ged',
    mimeType: 'text/plain',
    buffer: Buffer.from(records.join('\n') + '\n0 TRLR'),
  })
  await page.locator('.apply').click()
  await page.getByText('Avec cousins', { exact: true }).click()
  await expect(page.locator('.card')).toHaveCount(17)
  await expect(page.locator('.card').filter({ hasText: /Nom16/i })).toBeVisible()
})

for (const width of [1280, 390]) {
  test('replier et rouvrir les personnes à ' + width + ' px', async ({ page }) => {
    await page.setViewportSize({ width, height: 820 })
    await page.goto(pathToFileURL('dist/Racines.html').href)
    await page.locator('header input[type=file]').setInputFiles('tests/fixtures/family.json')
    await page.locator('.apply').click()
    const toggle = page.locator('.directory-toggle')
    const search = page.getByRole('searchbox')
    if (width <= 800) {
      await expect(search).toBeHidden()
      await toggle.click()
    }
    await search.fill('a')
    const paper = page.locator('.paper')
    const transform = () => paper.evaluate((el) => getComputedStyle(el).transform)
    const before = await transform()
    await page.locator('.tools button').nth(1).click()
    await expect(paper).not.toHaveCSS('transform', before)
    const zoom = await transform()
    const tree = page.locator('section[familyTree]')
    const dimension = width > 800 ? 'width' : 'height'
    const initial = (await tree.boundingBox())![dimension]
    await expect(toggle).toHaveAccessibleName('Masquer les personnes')
    await expect(toggle.locator('svg')).toHaveCSS('transform', 'none')
    await toggle.click()
    await expect(search).toBeHidden()
    await expect(toggle).toHaveAccessibleName('Afficher les personnes')
    await expect(toggle.locator('svg')).toHaveCSS('transform', 'matrix(-1, 0, 0, -1, 0, 0)')
    expect((await tree.boundingBox())![dimension]).toBeGreaterThan(initial)
    await expect(paper).toHaveCSS('transform', zoom)
    await toggle.click()
    await expect(search).toHaveValue('a')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })
}
