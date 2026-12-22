import type { Person } from '../person'
import type { Category, LifeEvent } from '../history'
import { all, first, describe, readRecords, textOf, type GedRecord } from './records.ts'

const types: Record<string, [Category, string]> = {
  BIRT: ['birth', 'Naissance'],
  DEAT: ['death', 'Décès'],
  MARR: ['union', 'Mariage'],
  RESI: ['move', 'Résidence'],
  OCCU: ['work', 'Profession'],
  EDUC: ['education', 'Études'],
  BAPM: ['baptism', 'Baptême'],
  CHR: ['baptism', 'Baptême'],
  EMIG: ['journey', 'Émigration'],
  IMMI: ['journey', 'Immigration'],
  EVEN: ['other', 'Événement'],
  BURI: ['other', 'Inhumation'],
  CREM: ['other', 'Crémation'],
  DIV: ['other', 'Divorce'],
  ENGA: ['other', 'Fiançailles'],
  ADOP: ['other', 'Adoption'],
  CENS: ['other', 'Recensement'],
  NATU: ['other', 'Naturalisation'],
  NOTE: ['memory', 'Note'],
  SOUR: ['other', 'Source'],
  FACT: ['other', 'Fait'],
}
function personFrom(record: GedRecord): Person {
  const name = all(record, 'NAME')[0]
  const parts = name?.value.match(/^([^/]*)\/([^/]*)\/(.*)$/)
  const given = name && (first(name, 'GIVN') || parts?.[1].trim())
  const surname = name && (first(name, 'SURN') || parts?.slice(2).join(' ').trim())
  const person: Person = {
    id: record.id!,
    name: name?.value.replaceAll('/', '').trim() || [given, surname].filter(Boolean).join(' '),
    birth: '',
    death: '',
    place: '',
    parents: [],
    partners: [],
  }
  if (given !== undefined || surname !== undefined)
    Object.assign(person, { given: given ?? '', surname: surname ?? '' })
  const sex = first(record, 'SEX')
  if (sex) person.sex = sex
  return person
}
function relationship(record: GedRecord, people: Map<string, Person>) {
  const ids = (tag: string) =>
    all(record, tag).map((link) => {
      const id = link.value.trim()
      if (!people.has(id)) throw Error('Personne introuvable à la ligne ' + link.line)
      return id
    })
  const parents = [...new Set([...ids('HUSB'), ...ids('WIFE')])]
  for (const id of parents)
    people.get(id)!.partners.push(...parents.filter((other) => other !== id))
  for (const id of ids('CHIL')) people.get(id)!.parents.push(...parents)
  return parents
}
function makeEvent(
  record: GedRecord,
  personIds: string[],
  index: Map<string, GedRecord>,
): LifeEvent {
  const [category, label] = types[record.tag]
  const description = ['NOTE', 'SOUR'].includes(record.tag)
  const notes = record.children
    .filter((r) => ['NOTE', 'SOUR'].includes(r.tag))
    .map((r) => describe(r, index))
  if (description) notes.unshift(describe(record, index))
  const value = textOf(record).trim()
  const title = first(record, 'TYPE') || (!description && value !== 'Y' && value) || label
  return {
    id: 'ged:' + record.line,
    category,
    title,
    personIds,
    date: first(record, 'DATE'),
    place: first(record, 'PLAC'),
    story: notes.join('\n'),
    documents: [],
  }
}
function singleValue(values: string[]) {
  const distinct = [...new Set(values.filter(Boolean))]
  return distinct.length === 1 ? distinct[0] : ''
}
function setCardFacts(person: Person, events: LifeEvent[]) {
  const births = events.filter((e) => e.category === 'birth')
  const deaths = events.filter((e) => e.category === 'death')
  person.birth = singleValue(births.map((e) => e.date))
  person.place = singleValue(births.map((e) => e.place))
  person.death = singleValue(deaths.map((e) => e.date))
}
export function unprojectedTags(raw: string) {
  const tags = new Set<string>()
  for (const record of readRecords(raw)) {
    if (!['INDI', 'FAM'].includes(record.tag)) {
      if (!['HEAD', 'TRLR'].includes(record.tag)) tags.add(record.tag)
      continue
    }
    for (const field of record.children) {
      if (
        !Object.hasOwn(types, field.tag) &&
        !['NAME', 'SEX', 'HUSB', 'WIFE', 'CHIL'].includes(field.tag)
      )
        tags.add(field.tag)
      for (const part of field.children)
        if (
          ![
            'DATE',
            'PLAC',
            'NOTE',
            'SOUR',
            'TYPE',
            'CONT',
            'CONC',
            'GIVN',
            'SURN',
            'PAGE',
          ].includes(part.tag)
        )
          tags.add(part.tag)
    }
  }
  return [...tags].sort()
}
export function readGedcom(raw: string) {
  const records = readRecords(raw)
  const index = new Map<string, GedRecord>()
  const people = new Map<string, Person>()
  for (const record of records) {
    if (record.id) index.set(record.id, record)
    if (record.tag !== 'INDI') continue
    if (!record.id) throw Error('Identifiant manquant à la ligne ' + record.line)
    people.set(record.id, personFrom(record))
  }
  const events: LifeEvent[] = []
  for (const record of records) {
    const person = record.id ? people.get(record.id) : undefined
    const ids = person ? [person.id] : record.tag === 'FAM' ? relationship(record, people) : []
    if (!ids.length) continue
    const start = events.length
    for (const child of record.children) {
      if (!Object.hasOwn(types, child.tag)) continue
      if (!person && ['BIRT', 'DEAT'].includes(child.tag)) continue
      if (child.value === 'N' && ['BIRT', 'DEAT', 'MARR', 'DIV'].includes(child.tag)) continue
      const event = makeEvent(child, ids, index)
      events.push(event)
    }
    if (person) setCardFacts(person, events.slice(start))
  }
  return { people: [...people.values()], events }
}
