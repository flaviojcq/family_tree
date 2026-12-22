import type { Person } from '../person'
import { pairGap } from './geometry.ts'
import { parentOrder, type Card } from './geometry.ts'
export function closeFamily(p: Person, kids: Person[], relatives: (ids: string[]) => Person[]) {
  const pair = [p, ...relatives(p.partners)]
  const first = kids.find((k) => k.parents.includes(pair[1]?.id))
  if (pair.length === 2) {
    pair.sort(
      (a, b) =>
        parentOrder(a, b) ||
        (first ? first.parents.indexOf(a.id) - first.parents.indexOf(b.id) : 0),
    )
  }
  const gap = pairGap
  const spans = pair.map((person) => gap * Math.max(1, person.parents.length))
  const total = spans.reduce((a, b) => a + b, 0) + 24 * (pair.length - 1)
  const width = Math.max(900, kids.length * gap + 48, total + 48)
  const nodes: Card[] = []
  let start = (width - total) / 2
  for (const [i, person] of pair.entries()) {
    const x = width / 2 + (i - (pair.length - 1) / 2) * gap
    nodes.push({ person, x, y: 324, side: false })
    const parentCenter = start + spans[i] / 2
    relatives(person.parents)
      .sort(parentOrder)
      .forEach((parent, j) => {
        nodes.push({
          person: parent,
          x: parentCenter + (j - (person.parents.length - 1) / 2) * gap,
          y: 94,
          level: 1,
          side: false,
        })
      })
    start += spans[i] + 24
  }
  const partnerIndex = (child: Person) =>
    pair.findIndex((q) => q !== p && child.parents.includes(q.id))
  kids
    .slice()
    .sort((a, b) => partnerIndex(a) - partnerIndex(b))
    .forEach((person, i) => {
      nodes.push({
        person,
        x: width / 2 + (i - (kids.length - 1) / 2) * gap,
        y: 554,
        side: false,
      })
    })
  const center = nodes.find((n) => n.person === p)!.x
  return {
    nodes,
    width,
    center,
    height: 648,
    focusY: 324,
    highest: 0,
    below: 0,
    available: 0,
    cycle: false,
  }
}
