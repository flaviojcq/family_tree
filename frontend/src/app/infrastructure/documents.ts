import {
  formats,
  maxFileSize,
  readArchive,
  type Archive,
  type DocumentRef,
} from '../domain/history'

export function attachment(file: File): DocumentRef {
  if (!formats.includes(file.type) || !file.size || file.size > maxFileSize)
    throw Error('Choisis un PDF, une image JPEG, PNG ou WebP de 10 Mo maximum.')
  return { id: crypto.randomUUID(), name: file.name, type: file.type, size: file.size }
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(Error('Lecture du document impossible.'))
    reader.readAsDataURL(blob)
  })
}
export async function portable(archive: Archive, load: (doc: DocumentRef) => Promise<Blob>) {
  const files: Record<string, string> = {}
  for (const e of archive.events)
    for (const doc of e.documents) {
      files[doc.id] = await encode(await load(doc))
    }
  return new Blob([JSON.stringify({ ...archive, files }, null, 2)], { type: 'application/json' })
}
export function unpack(raw: string) {
  const archive = readArchive(raw)
  const files = new Map<string, Blob>()
  const encoded = raw.trimStart().startsWith('{') ? JSON.parse(raw).files : null
  for (const e of archive.events)
    for (const doc of e.documents) {
      const content = encoded?.[doc.id]
      if (typeof content !== 'string')
        throw Error('Document manquant. Utilise un export JSON complet.')
      const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0))
      if (bytes.length !== doc.size) throw Error('Document incomplet.')
      doc.id = crypto.randomUUID()
      files.set(doc.id, new Blob([bytes], { type: doc.type }))
    }
  return { archive, files }
}
