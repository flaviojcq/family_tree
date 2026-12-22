import { vital, type Archive, type LifeEvent } from '../domain/history.ts'
import { reviewEvidence } from '../domain/evidence.ts'
import { unprojectedTags } from '../domain/gedcom/reader.ts'
import { normalize } from '../domain/person.ts'

function sameIdentities(a: Archive, b: Archive) {
  const names = new Map(a.people.map((p) => [p.id, normalize(p.name)]))
  return (
    names.size === b.people.length && b.people.every((p) => names.get(p.id) === normalize(p.name))
  )
}
function fingerprint(event: LifeEvent) {
  return JSON.stringify([
    event.category,
    event.title,
    event.date,
    event.place,
    event.story,
    [...event.personIds].sort(),
  ])
}
// Only complete empty fields on legacy events generated from the card.
function completeLegacy(original: LifeEvent, source: LifeEvent) {
  if (original.title !== source.title || original.date !== source.date) return null
  if (original.place && original.place !== source.place) return null
  if (original.story && original.story !== source.story) return null
  return { ...original, place: source.place, story: source.story }
}
export function enrich(current: Archive, incoming: Archive): Archive {
  if (!incoming.gedcom || !sameIdentities(current, incoming))
    throw Error('Identités différentes. Rapprochement impossible.')
  if (current.gedcom && current.gedcom !== incoming.gedcom)
    throw Error('Une autre source GEDCOM est déjà enregistrée.')
  if (incoming.events.some((event) => event.documents.length))
    throw Error('Enrichissement réservé au GEDCOM sans pièces jointes.')
  const legacy = new Map(current.events.map((event, i) => [event.id, i]))
  const known = new Set(current.events.map(fingerprint))
  const events = current.events.slice()
  for (const event of incoming.events) {
    if (known.has(fingerprint(event))) continue
    const candidate = legacy.get(event.category + ':' + event.personIds[0])
    if (vital(event.category) && candidate !== undefined) {
      const original = events[candidate]
      const completed =
        original.category === event.category && original.personIds[0] === event.personIds[0]
          ? completeLegacy(original, event)
          : null
      if (completed) {
        events[candidate] = completed
        continue
      }
    }
    events.push({ ...event, id: crypto.randomUUID() })
  }
  return { ...current, events, gedcom: incoming.gedcom }
}
export function planImport(current: Archive, incoming: Archive, fromGedcom = true) {
  const canEnrich =
    fromGedcom &&
    !!incoming.gedcom &&
    (!current.gedcom || current.gedcom === incoming.gedcom) &&
    sameIdentities(current, incoming)
  const tags = incoming.gedcom ? unprojectedTags(incoming.gedcom) : []
  const existing = new Map(current.people.map((person) => [person.id, person]))
  const links = (ids: string[]) => JSON.stringify([...ids].sort())
  const changedRelations = incoming.people.filter((person) => {
    const old = existing.get(person.id)
    return (
      old &&
      (links(person.parents) !== links(old.parents) ||
        links(person.partners) !== links(old.partners))
    )
  }).length
  return {
    canEnrich,
    tags,
    changedRelations,
    mergedLabel: canEnrich ? summary(enrich(current, incoming)) : '',
  }
}
export function summary(archive: Archive) {
  return [
    archive.people.length + ' personnes',
    archive.events.length + ' événements',
    reviewEvidence(archive).warnings.size + ' fiches à vérifier',
  ].join(' · ')
}
