import type { Person } from './person'
import type { LifeEvent } from './history'
import { readGedcom } from './gedcom/reader.ts'
export function parse(raw: string, events: LifeEvent[] = []): Person[] {
  const data = raw.trimStart()
  if (data.startsWith('[')) return validatePeople(JSON.parse(data))
  const result = readGedcom(raw)
  for (const event of result.events) events.push(event)
  return validatePeople(result.people)
}
export function validatePeople(rows: Person[]) {
  if (!Array.isArray(rows)) throw Error('Personnes invalides')
  if (!rows.length) throw Error('Arbre vide')
  const ids = new Set<string>()
  for (const p of rows) {
    if (
      !p.id ||
      ids.has(p.id) ||
      ![p.id, p.name, p.birth, p.death, p.place].every((v) => typeof v === 'string')
    )
      throw Error('Fiche invalide')
    ids.add(p.id)
    p.name = p.name.trim() || 'Inconnu ' + p.id
  }
  for (const p of rows) {
    for (const k of ['parents', 'partners'] as const) {
      if (!Array.isArray(p[k]) || p[k].some((x) => !ids.has(x) || x === p.id))
        throw Error('Lien invalide')
      p[k] = [...new Set(p[k])]
    }
  }
  return rows
}
