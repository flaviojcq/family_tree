import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { treeHandler } from '../local-tree.mjs'
import {
  changeEvent,
  readArchive,
  timeline,
  validateArchive,
} from '../frontend/src/app/domain/history.ts'
const raw = await readFile('tests/fixtures/family.json', 'utf8')
const event = {
  id: 'a',
  category: 'union',
  title: 'Mariage',
  date: '1999',
  place: 'Lyon',
  story: 'Un samedi',
  personIds: ['1', '2'],
  documents: [],
}
test('ancien format, date partielle et événement partagé modifié depuis les deux fiches', () => {
  const old = readArchive(raw)
  const next = changeEvent(old, undefined, event)
  const updated = changeEvent(next, event, { ...event, story: 'Un dimanche' })
  for (const id of event.personIds) {
    const list = timeline(updated.events, id)
    assert.deepEqual(
      list.map((e) => e.category),
      ['birth', 'union'],
    )
    assert.equal(list.at(-1).story, 'Un dimanche')
  }
  assert.equal(timeline(updated.events, '3').length, 1)
  assert.equal(changeEvent(updated, event, null).events.length, old.events.length)
  const dates = ['', 'vers 1922', '1900-06-02', '13/04/1900', '1 JAN 1900']
  assert.deepEqual(
    timeline(
      dates.map((date) => ({ ...event, date })),
      '1',
    ).map((e) => e.date),
    ['1 JAN 1900', '13/04/1900', '1900-06-02', 'vers 1922', ''],
  )
})
test('les dates de la carte sont préservées et les événements invalides sont refusés', () => {
  const a = readArchive(raw)
  const b = a.events.find((e) => e.id === 'birth:1')
  const changed = changeEvent(a, b, { ...b, date: '1982', place: 'Lille' })
  assert.equal(changed.people[0].birth, a.people[0].birth)
  assert.notEqual(a.people[0].birth, '1982')
  assert.equal(changed.people[0].place, a.people[0].place)
  assert.equal(changeEvent(a, undefined, { ...b, id: 'double' }).events.length, a.events.length + 1)
  assert.throws(() => changeEvent(a, undefined, { ...event, personIds: ['absent'] }))
  assert.throws(() => changeEvent(a, undefined, { ...event, personIds: ['1', '1'] }))
  assert.throws(() => validateArchive({ ...a, version: 2 }))
})
test('document et événement local, réouverture, conflits et import avec copie de secours', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'racines-history-'))
  const server = createServer(treeHandler(dir))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })
  const url = 'http://127.0.0.1:' + server.address().port + '/api/racines'
  const headers = { 'X-Racines': 'local' }
  const put = (data, h = {}) =>
    fetch(url, {
      method: 'PUT',
      body: JSON.stringify(data),
      headers: { ...headers, 'Content-Type': 'application/json', ...h },
    })
  const file = Buffer.from('%PDF-1.4 test')
  const doc = { id: randomUUID(), type: 'application/pdf', name: 'acte.pdf', size: file.length }
  const route = url + '/documents/' + doc.id
  const archive = changeEvent(readArchive(raw), undefined, { ...event, documents: [doc] })
  assert.equal((await put(archive, { 'If-None-Match': '*' })).status, 404)
  const upload = (bytes = file) =>
    fetch(route, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/octet-stream' },
      body: bytes,
    })
  assert.equal((await upload()).status, 204)
  assert.equal((await upload()).status, 204)
  assert.equal((await upload(Buffer.from('different'))).status, 409)
  assert.equal((await fetch(route, { headers })).status, 404)
  const legacy = await put(JSON.parse(raw), { 'If-None-Match': '*' })
  assert.equal(legacy.status, 204)
  const result = await put(archive, { 'If-Match': legacy.headers.get('etag') })
  assert.deepEqual(
    JSON.parse(await readFile(join(dir, 'avant-migration.json'), 'utf8')),
    JSON.parse(raw),
  )
  assert.equal(result.status, 204)
  const etag = result.headers.get('etag')
  assert.equal((await fetch(route)).status, 403)
  assert.deepEqual(Buffer.from(await (await fetch(route, { headers })).arrayBuffer()), file)
  const current = await fetch(url, { headers })
  assert.equal(current.headers.get('etag'), etag)
  assert.deepEqual(readArchive(await current.text()), archive)
  assert.equal(
    (await put(readArchive(raw), { 'If-Match': etag, 'X-Racines-Import': 'replace' })).status,
    204,
  )
  assert.deepEqual(readArchive(await readFile(join(dir, 'avant-import.json'), 'utf8')), archive)
  assert.equal((await put(archive, { 'If-Match': etag })).status, 412)
  assert.equal((await fetch(route, { headers })).status, 404)
})

test('import GEDCOM, profession et mariage partagé', () => {
  const raw = [
    '0 @A@ INDI',
    '1 OCCU Médecin',
    '2 DATE 1950',
    '2 PLAC Tours',
    '0 @B@ INDI',
    '0 @F@ FAM',
    '1 MARR',
    '2 DATE 8 JUN 1951',
    '1 HUSB @A@',
    '1 WIFE @B@',
  ].join('\n')
  const archive = readArchive(raw)
  assert.equal(archive.events[0].place, 'Tours')
  assert.equal(archive.events[1].category, 'union')
  assert.deepEqual(archive.events[1].personIds, ['@A@', '@B@'])
})
