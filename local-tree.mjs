import { mkdir, readFile, rename, rm, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import { readArchive, maxFileSize, validId } from './frontend/src/app/domain/history.ts'

const revision = (bytes) => '"' + createHash('sha256').update(bytes).digest('hex') + '"'
async function body(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new RangeError()
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
async function atomicSave(directory, file, data) {
  const temp = join(directory, randomUUID() + '.tmp')
  try {
    await writeFile(temp, data, { flag: 'wx', mode: 0o600 })
    await rename(temp, file)
  } finally {
    await rm(temp, { force: true })
  }
}
async function handleDocument(req, reply, { file, documents }, id) {
  const path = join(documents, id)
  if (req.method === 'GET') {
    const archive = readArchive(await readFile(file, 'utf8'))
    if (!archive.events.some((e) => e.documents.some((d) => d.id === id))) return reply(404)
    return reply(200, await readFile(path), {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment',
    })
  }
  if (req.method !== 'PUT') return reply(405)
  if (req.headers['content-type'] !== 'application/octet-stream') return reply(415)
  const bytes = await body(req, maxFileSize)
  if (!bytes.length) return reply(400)
  await mkdir(documents, { recursive: true })
  try {
    await writeFile(path, bytes, { flag: 'wx', mode: 0o600 })
  } catch (error) {
    // A retry after a failed metadata save can safely reuse identical bytes.
    if (error.code !== 'EEXIST' || !(await readFile(path)).equals(bytes)) throw error
  }
  return reply(204)
}
async function persistArchive({ directory, file, documents }, req, reply, raw, archive) {
  await mkdir(directory, { recursive: true })
  const old = await readFile(file).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!req.headers['if-match'] && req.headers['if-none-match'] !== '*') return reply(428)
  if (req.headers['if-match'] && (!old || req.headers['if-match'] !== revision(old)))
    return reply(412)
  if (req.headers['if-none-match'] === '*' && old) return reply(412)
  for (const e of archive.events)
    for (const d of e.documents) {
      const metadata = await stat(join(documents, d.id))
      if (metadata.size !== d.size) return reply(400)
    }
  const bytes =
    JSON.stringify(raw.trimStart().startsWith('[') ? archive.people : archive, null, 2) + '\n'
  const upgrading = old?.toString('utf8').trimStart().startsWith('[') && bytes.startsWith('{')
  if (upgrading) {
    await atomicSave(directory, join(directory, 'avant-migration.json'), old)
  }
  if (old && req.headers['x-racines-import'] === 'replace') {
    await atomicSave(directory, join(directory, 'avant-import.json'), old)
  }
  await atomicSave(directory, file, bytes)
  return reply(204, '', { ETag: revision(bytes) })
}
export function treeHandler(directory) {
  const file = join(directory, 'arbre.json')
  const documents = join(directory, 'documents')
  const paths = { directory, file, documents }
  let writing = false
  async function update(req, reply) {
    if (req.method !== 'PUT') return reply(405)
    if (req.headers['content-type'] !== 'application/json') return reply(415)
    const raw = (await body(req, 32 * 1024 * 1024)).toString('utf8')
    if (!/^\s*[\[{]/.test(raw)) return reply(400)
    let archive
    try {
      archive = readArchive(raw)
    } catch {
      return reply(400)
    }
    if (writing) return reply(409)
    writing = true
    try {
      return await persistArchive(paths, req, reply, raw, archive)
    } finally {
      writing = false
    }
  }
  return async (req, res) => {
    const reply = (code, data = '', headers = {}) => {
      res.writeHead(code, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        ...headers,
      })
      res.end(data)
    }
    const { host, origin } = req.headers
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      req.headers['x-racines'] !== 'local' ||
      (origin && origin !== 'http://' + host) ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
    )
      return reply(403)
    try {
      const id = req.url.match(/^\/api\/racines\/documents\/([^/]+)$/)?.[1]
      if (id && validId(id)) return await handleDocument(req, reply, paths, id)
      if (req.url !== '/api/racines') return reply(404)
      if (req.method === 'GET') {
        try {
          const bytes = await readFile(file)
          return reply(200, bytes, { ETag: revision(bytes) })
        } catch (error) {
          if (error.code === 'ENOENT') return reply(204)
          throw error
        }
      }
      return await update(req, reply)
    } catch (error) {
      return reply(
        error instanceof RangeError
          ? 413
          : error.code === 'EEXIST'
            ? 409
            : error.code === 'ENOENT'
              ? 404
              : 500,
      )
    }
  }
}
