import { JSDOM, VirtualConsole } from 'jsdom'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('fiche, événement partagé, pièce jointe et aller-retour du JSON autonome', async (t) => {
  const errors = []
  const console = new VirtualConsole()
  console.on('error', (...values) => errors.push(...values))
  console.on('jsdomError', (e) => errors.push(e))
  const { window: w } = new JSDOM(readFileSync('dist/Racines.html', 'utf8'), {
    url: 'https://example.test/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: console,
  })
  t.after(() => w.close())
  w.ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  let downloaded
  w.URL.createObjectURL = (blob) => {
    downloaded = blob
    return 'blob:demo'
  }
  w.URL.revokeObjectURL = () => {}
  w.HTMLAnchorElement.prototype.click = () => {}
  w.confirm = () => true
  const doc = w.document
  const q = (s) => doc.querySelector(s)
  const wait = () => new Promise((resolve) => setTimeout(resolve, 80))
  const click = async (selector) => {
    assert.ok(q(selector), selector)
    q(selector).click()
    await wait()
  }
  const type = async (selector, value) => {
    const el = q(selector)
    el.value = value
    el.dispatchEvent(new w.Event('input', { bubbles: true }))
    await wait()
  }
  const attach = async (selector, file) => {
    const el = q(selector)
    Object.defineProperty(el, 'files', { value: [file], configurable: true })
    el.dispatchEvent(new w.Event('change', { bubbles: true }))
    await wait()
  }
  w.eval(q('script').textContent)
  await wait()
  assert.equal(q('.card'), null)
  await attach('header input[type=file]', {
    text: async () => readFileSync('tests/fixtures/family.json', 'utf8'),
  })
  await click('.apply')
  assert.equal(doc.querySelectorAll('.card').length, 9)
  await click('.modes button:nth-child(3)')
  assert.equal(q('.card.side').style.width, '148px')
  assert.equal(q('.card.side').style.height, '100px')
  assert.equal(q('.card.side i'), null)
  assert.equal(q('.card.side .surname').textContent, 'Moreau')
  const scope = doc.querySelectorAll('.modes select')[1]
  scope.value = '2'
  scope.dispatchEvent(new w.Event('change'))
  await wait()
  await click('.modes button:first-child')
  await click('.card.chosen')
  await click('.add')
  await type('[formControlName=title]', 'Séjour à Nantes')
  await type('[formControlName=date]', '2017')
  await type('[formControlName=story]', 'En famille')
  await type('form input[type=search]', 'Gabriel')
  await click('.suggestions button')
  await attach(
    'form input[type=file]',
    new w.File(['%PDF-1.4 test'], 'source.pdf', { type: 'application/pdf' }),
  )
  await click('form button[type=submit]')
  assert.match(q('life-timeline').textContent, /Séjour à Nantes/)
  await click('.person')
  assert.equal(q('#profileName').textContent, 'Gabriel Laurent')
  assert.match(q('life-timeline').textContent, /Séjour à Nantes/)
  assert.equal(q('h1').textContent, 'Camille Moreau')
  await click('.file')
  assert.equal(downloaded.size, 13)
  await click('.close')
  await click('.switch button:last-child')
  await type('family-journal input', 'sejour')
  assert.equal(doc.querySelectorAll('family-journal article').length, 1)
  assert.equal(doc.querySelectorAll('family-journal .who').length, 2)
  await click('.switch button:first-child')
  await click('.actions button:not(.primary)')
  const raw = await new Promise((resolve) => {
    const reader = new w.FileReader()
    reader.onload = () => resolve(reader.result)
    reader.readAsText(downloaded)
  })
  assert.equal(Object.keys(JSON.parse(raw).files).length, 1)
  await attach('header input[type=file]', { text: async () => raw })
  await click('.apply')
  await click('.card.chosen')
  assert.match(q('life-timeline').textContent, /source.pdf/)
  await click('.timeline article:last-child .edit')
  await type('[formControlName=title]', 'Vacances à Nantes')
  await click('form button[type=submit]')
  assert.match(q('life-timeline').textContent, /Vacances à Nantes/)
  await click('.timeline article:last-child .edit')
  await click('.danger')
  assert.doesNotMatch(q('life-timeline').textContent, /Vacances à Nantes/)
  assert.deepEqual(errors, [])
})
