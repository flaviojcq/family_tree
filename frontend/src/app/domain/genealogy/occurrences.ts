import type { Person } from '../person'
import type { Card } from './geometry'

export interface TreeOccurrence extends Card {
  key: string
  parentKeys: string[]
}

export function asOccurrence(node: Card, originals: Map<string, Person>): TreeOccurrence {
  const { id, parents } = node.person
  return { ...node, key: id, parentKeys: parents, person: originals.get(id) ?? node.person }
}

export function groupOccurrences(nodes: TreeOccurrence[]) {
  const groups = new Map<string, TreeOccurrence[]>()
  for (const node of nodes) {
    const id = node.person.id
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id)!.push(node)
  }
  for (const group of groups.values()) group.sort((a, b) => a.y - b.y || a.x - b.x)
  return groups
}

// Bound the number of copies during traversal. A pedigree can grow exponentially
// even when the archive contains very few distinct people.
const maxExtraCards = 2000
export function expandPedigree(root: Person, people: Map<string, Person>, limit: number) {
  const index = new Map(people)
  const originals = new Map<string, Person>()
  const depth = new Map<string, number>()
  const queue: Person[] = []
  let serial = 0
  let extra = 0
  function add(person: Person, level: number) {
    let id = person.id
    while (depth.has(id) || (id !== person.id && index.has(id))) id = 'occurrence-' + ++serial
    if (id !== person.id) extra++
    originals.set(id, person)
    const copy = { ...person, id, parents: [] as string[] }
    index.set(id, copy)
    depth.set(id, level)
    queue.push(copy)
    return id
  }
  add(root, 0)
  for (const copy of queue) {
    const level = depth.get(copy.id)!
    if (limit && level >= limit) continue
    const source = originals.get(copy.id)!
    for (const id of source.parents) {
      copy.parents.push(add(people.get(id)!, level + 1))
      if (extra > maxExtraCards) return null
    }
  }
  return { index, originals, depth }
}
