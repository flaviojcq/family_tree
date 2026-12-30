import type { TreeOccurrence } from './occurrences'
import type { Person } from '../person'

const gap = 25
const yearOf = (person: Person) => Number(person.birth.match(/\b\d{4}\b/)?.[0]) || null
export const birthYear = (node: TreeOccurrence) => yearOf(node.person)

type Relative = { id: string; parents: string[]; children: string[]; year: number | null }

// Read only recorded births so an estimated year cannot pass from one union to another.
function partnerYears(people: Person[], visible: Set<string>) {
  const recorded = new Map(people.map((p) => [p.id, yearOf(p)]))
  const partners = new Map<string, string[]>()
  for (const p of people) partners.set(p.id, [...(p.partners ?? [])])
  for (const p of people) for (const id of p.partners ?? []) partners.get(id)?.push(p.id)
  return (person: Person) => {
    const dated = partners.get(person.id)?.filter((id) => recorded.get(id))
    const id = dated?.find((id) => visible.has(id)) ?? dated?.[0]
    return id ? (recorded.get(id) ?? null) : null
  }
}

// Resolve an entire layer before using its dates, independently of import order.
function propagate(index: Map<string, Relative>, today: number, direction: 'parents' | 'children') {
  const upward = direction === 'parents'
  let frontier = [...index.values()].filter((p) => p.year !== null)
  let changed = false
  while (frontier.length) {
    const next = new Map<Relative, number>()
    for (const source of frontier) {
      const year = upward ? source.year! - gap : Math.min(today, source.year! + gap)
      for (const id of source[direction]) {
        const target = index.get(id)
        if (target?.year !== null) continue
        const previous = next.get(target) ?? year
        next.set(target, upward ? Math.min(previous, year) : Math.max(previous, year))
      }
    }
    for (const [p, year] of next) p.year = year
    frontier = [...next.keys()]
    if (frontier.length) changed = true
  }
  return changed
}

function resolveFamily(index: Map<string, Relative>, today: number) {
  for (const p of index.values()) for (const id of p.parents) index.get(id)?.children.push(p.id)
  // Trace children first, then fill descendants. A newly placed child may
  // provide the only anchor for an undated second parent.
  do {
    propagate(index, today, 'parents')
  } while (propagate(index, today, 'children'))
}

export function timelineYears(nodes: TreeOccurrence[], today: number, people?: Person[]) {
  const index = new Map<string, Relative>()
  const key = (n: TreeOccurrence) => (people ? n.person.id : n.key)
  const partnerYear = partnerYears(
    people ?? nodes.map((n) => n.person),
    new Set(nodes.map((n) => n.person.id)),
  )
  if (people) {
    for (const p of people)
      index.set(p.id, {
        id: p.id,
        parents: p.parents,
        children: [],
        year: yearOf(p) ?? partnerYear(p),
      })
  } else {
    for (const n of nodes)
      index.set(n.key, {
        id: n.key,
        parents: n.parentKeys,
        children: [],
        year: birthYear(n) ?? partnerYear(n.person),
      })
  }
  resolveFamily(index, today)
  const levels = [...new Set(nodes.map((n) => n.y))].sort((a, b) => b - a)
  const rows = new Map<number, number[]>()
  for (const n of nodes) {
    const year = index.get(key(n))!.year
    if (year === null) continue
    if (!rows.has(n.y)) rows.set(n.y, [])
    rows.get(n.y)!.push(year)
  }
  for (const dates of rows.values()) dates.sort((a, b) => a - b)
  return nodes.map((n) => {
    const row = rows.get(n.y)
    return (
      index.get(key(n))!.year ??
      row?.[Math.floor(row.length / 2)] ??
      today - levels.indexOf(n.y) * gap
    )
  })
}
