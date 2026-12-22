import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { treeHandler } from '../local-tree.mjs'

test('sauvegarde locale, relecture après redémarrage et rejet des imports invalides', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'racines-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  async function start() {
    const server = createServer(treeHandler(join(dir, 'private')))
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    t.after(() => server.close())
    return 'http://127.0.0.1:' + server.address().port + '/api/racines'
  }
  const url = await start()
  const headers = { 'X-Racines': 'local', 'Content-Type': 'application/json' }
  const put = (body, revision) =>
    fetch(url, {
      method: 'PUT',
      headers: { ...headers, ...(revision ? { 'If-Match': revision } : { 'If-None-Match': '*' }) },
      body,
    })
  const demo = await readFile('tests/fixtures/family.json', 'utf8')
  assert.equal((await fetch(url, { headers })).status, 204)
  assert.equal((await put(demo)).status, 204)
  assert.equal((await put('[]')).status, 400)
  assert.equal((await fetch(url)).status, 403)
  assert.equal(
    (
      await fetch(url, {
        method: 'PUT',
        headers: { ...headers, Origin: 'https://example.org' },
        body: demo,
      })
    ).status,
    403,
  )
  const fresh = await start()
  assert.deepEqual(await (await fetch(fresh, { headers })).json(), JSON.parse(demo))
  const updated = JSON.parse(demo)
  updated[0].name = 'Nouvel import'
  assert.equal((await fetch(url, { method: 'PUT', headers, body: demo })).status, 428)
  const revision = (await fetch(url, { headers })).headers.get('etag')
  assert.equal((await put(JSON.stringify(updated), revision)).status, 204)
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'private', 'arbre.json'), 'utf8')), updated)
})
