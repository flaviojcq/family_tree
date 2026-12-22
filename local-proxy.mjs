import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { treeHandler } from './local-tree.mjs'

// Only ng serve loads this file. The static build has no access to the project.
const directory = fileURLToPath(new URL('./private/', import.meta.url))
const server = createServer(treeHandler(directory))
await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(0, '127.0.0.1', resolve)
})
server.unref()

export default {
  '^/api/racines(?:/documents/[a-f0-9-]+)?$': {
    target: 'http://127.0.0.1:' + server.address().port,
  },
}
