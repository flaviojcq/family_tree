import type { Archive, LifeEvent } from './history'
import type { Person } from './person'
import { vital } from './history.ts'

function indexVitals(events: LifeEvent[]) {
  const byPerson = new Map<string, LifeEvent[]>()
  for (const event of events) {
    if (!vital(event.category)) continue
    const id = event.personIds[0]
    if (!byPerson.has(id)) byPerson.set(id, [])
    byPerson.get(id)!.push(event)
  }
  return byPerson
}
function compare(label: string, card: string, journal: string[], warnings: string[]) {
  const values = [...new Set([card, ...journal].map((value) => value.trim()).filter(Boolean))]
  if (values.length > 1) warnings.push(label + ' — ' + values.join(' · '))
  return card || (values.length === 1 ? values[0] : '')
}
function inspectPerson(person: Person, events: LifeEvent[]) {
  const warnings: string[] = []
  const births = events.filter((event) => event.category === 'birth')
  const deaths = events.filter((event) => event.category === 'death')
  const birth = compare(
    'Date de naissance',
    person.birth,
    births.map((e) => e.date),
    warnings,
  )
  const place = compare(
    'Lieu de naissance',
    person.place,
    births.map((e) => e.place),
    warnings,
  )
  const death = compare(
    'Date de décès',
    person.death,
    deaths.map((e) => e.date),
    warnings,
  )
  compare(
    'Lieu de décès',
    '',
    deaths.map((e) => e.place),
    warnings,
  )
  if (births.length > 1 || deaths.length > 1)
    warnings.push('Plusieurs événements de naissance ou de décès à vérifier.')
  return { card: { ...person, birth, death, place }, warnings }
}
export function reviewEvidence(archive: Archive) {
  const events = indexVitals(archive.events)
  const warnings = new Map<string, string[]>()
  const people = archive.people.map((person) => {
    const reviewed = inspectPerson(person, events.get(person.id) ?? [])
    if (reviewed.warnings.length) warnings.set(person.id, reviewed.warnings)
    return reviewed.card
  })
  return { people, warnings }
}
