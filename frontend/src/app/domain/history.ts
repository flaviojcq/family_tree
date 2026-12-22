import type { Person } from './person'
import { parse, validatePeople } from './import.ts'

export const categories = {
  birth: 'Naissance',
  baptism: 'Baptême',
  union: 'Mariage ou union',
  move: 'Déménagement',
  education: 'Études',
  work: 'Vie professionnelle',
  military: 'Service militaire',
  journey: 'Voyage',
  memory: 'Souvenir',
  death: 'Décès',
  other: 'Autre',
}
export type Category = keyof typeof categories
export interface DocumentRef {
  id: string
  name: string
  type: string
  size: number
}
export interface LifeEvent {
  id: string
  personIds: string[]
  category: Category
  title: string
  date: string
  place: string
  story: string
  documents: DocumentRef[]
}
export interface Archive {
  version: 1
  gedcom?: string
  people: Person[]
  events: LifeEvent[]
}
export const maxFileSize = 10 * 1024 * 1024
export const formats = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const validId = (s: string) =>
  typeof s === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s)

export function initialArchive(people: Person[]): Archive {
  const events: LifeEvent[] = []
  for (const p of people) {
    for (const category of ['birth', 'death'] as const) {
      const place = category === 'birth' ? p.place : ''
      if (!p[category] && !place) continue
      events.push({
        id: category + ':' + p.id,
        category,
        title: categories[category],
        date: p[category],
        place,
        story: '',
        documents: [],
        personIds: [p.id],
      })
    }
  }
  return { version: 1, people, events }
}
export const vital = (category: Category) => category === 'birth' || category === 'death'

export function validateArchive(archive: Archive) {
  if (archive.version !== 1 || !Array.isArray(archive.events) || !Array.isArray(archive.people))
    throw Error('Format d’archive inconnu.')
  if (archive.gedcom !== undefined && typeof archive.gedcom !== 'string')
    throw Error('Source GEDCOM invalide')
  const people = new Set(archive.people.map((p) => p.id))
  const ids = new Set<string>(),
    documents = new Set<string>()
  for (const e of archive.events) {
    if (
      ![e.id, e.title, e.story, e.date, e.place, e.category].every((v) => typeof v === 'string') ||
      !e.id ||
      ids.has(e.id) ||
      !Object.hasOwn(categories, e.category) ||
      !e.title.trim() ||
      !Array.isArray(e.personIds) ||
      !e.personIds.length ||
      new Set(e.personIds).size !== e.personIds.length ||
      e.personIds.some((id) => !people.has(id)) ||
      !Array.isArray(e.documents)
    )
      throw Error('Événement ou participant invalide.')
    ids.add(e.id)
    if (vital(e.category)) {
      if (e.personIds.length !== 1)
        throw Error('Une naissance ou un décès concerne une seule personne.')
    }
    for (const doc of e.documents) {
      if (
        !validId(doc.id) ||
        documents.has(doc.id) ||
        typeof doc.name !== 'string' ||
        !doc.name.trim() ||
        !formats.includes(doc.type) ||
        !Number.isInteger(doc.size) ||
        doc.size <= 0 ||
        doc.size > maxFileSize
      )
        throw Error('Document invalide ou trop volumineux.')
      documents.add(doc.id)
    }
  }
  return archive
}
export function readArchive(raw: string): Archive {
  const data = raw.trimStart()
  if (data.startsWith('[')) return validateArchive(initialArchive(parse(raw)))
  if (data.startsWith('{')) {
    const { version, people, events, gedcom } = JSON.parse(raw)
    return validateArchive({
      version,
      people: validatePeople(people),
      events,
      ...(gedcom === undefined ? {} : { gedcom }),
    })
  }
  const events: LifeEvent[] = []
  return validateArchive({ version: 1, people: parse(raw, events), events, gedcom: raw })
}

// Card fields are independent evidence. Never overwrite them when editing a journal entry.
export function changeEvent(
  archive: Archive,
  previous: LifeEvent | undefined,
  next: LifeEvent | null,
): Archive {
  const events = archive.events.filter((e) => e.id !== previous?.id)
  if (next) events.push(next)
  return validateArchive({ ...archive, events })
}

const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
export function dateKey(value: string) {
  const iso = value.match(/^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/)
  if (iso) return Number(iso[1]) * 10000 + Number(iso[2] || 0) * 100 + Number(iso[3] || 0)
  const fr = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (fr) return Number(fr[3]) * 10000 + Number(fr[2]) * 100 + Number(fr[1])
  const year = value.match(/\b\d{4}\b/)
  if (!year) return Number.MAX_SAFE_INTEGER
  const ged = value.toUpperCase().match(/(?:(\d{1,2}) +)?([A-Z]{3}) +\d{4}/)
  return (
    Number(year[0]) * 10000 + (ged ? (months.indexOf(ged[2]) + 1) * 100 + Number(ged[1] || 0) : 0)
  )
}
export function timeline(events: LifeEvent[], id: string) {
  return events
    .filter((e) => e.personIds.includes(id))
    .sort((a, b) => dateKey(a.date) - dateKey(b.date))
}
