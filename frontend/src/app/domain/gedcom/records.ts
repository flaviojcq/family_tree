export interface GedRecord {
  tag: string
  id?: string
  value: string
  children: GedRecord[]
  line: number
}
export function readRecords(raw: string) {
  const roots: GedRecord[] = []
  const stack: GedRecord[] = []
  const ids = new Set<string>()
  for (const [index, line] of raw.split(/\r\n?|\n/).entries()) {
    if (!line.trim()) continue
    const match = line.trimStart().match(/^(\d+)\s+(?:(@[^@]+@)\s+)?([\w-]+)(?:\s(.*))?$/)
    if (!match || Number(match[1]) > stack.length)
      throw Error('Structure GEDCOM invalide à la ligne ' + (index + 1))
    const [, level, id, tag, value = ''] = match
    if (id && ids.has(id)) throw Error('Identifiant en double à la ligne ' + (index + 1))
    if (id) ids.add(id)
    stack.length = Number(level)
    const node = { tag, id, value, children: [], line: index + 1 }
    const parent = stack.at(-1)
    if (parent) parent.children.push(node)
    else roots.push(node)
    stack.push(node)
  }
  return roots
}
export const all = (record: GedRecord, tag: string) =>
  record.children.filter((child) => child.tag === tag)
export const first = (record: GedRecord, tag: string) => all(record, tag)[0]?.value.trim() ?? ''
export function textOf(record: GedRecord) {
  let text = record.value
  for (const part of record.children) {
    if (part.tag === 'CONT') text += '\n' + part.value
    if (part.tag === 'CONC') text += part.value
  }
  return text
}
export function describe(record: GedRecord, index: Map<string, GedRecord>) {
  const value = textOf(record)
  const linked = index.get(value.trim())
  const label = linked ? first(linked, 'TITL') || textOf(linked) || value : value
  if (record.tag !== 'SOUR') return label
  return ['Source', label, first(record, 'PAGE')].filter(Boolean).join(' · ')
}
