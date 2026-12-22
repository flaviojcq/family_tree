import type { Person } from '../person'
export type Block = { members: Person[]; x: number; width: number; level: number }
// Keep direct couples in pedigree order. Insert each sibling group at the
// gap that introduces the fewest inversions of parent-to-child links.
export function orderFamilies(
  line: Block[],
  position: Map<string, number>,
  direct: Set<string>,
  below: Block[],
) {
  const anchors = (block: Block) =>
    block.members.flatMap((person) => {
      const xs = person.parents.filter((id) => position.has(id)).map((id) => position.get(id)!)
      return xs.length ? [(Math.min(...xs) + Math.max(...xs)) / 2] : []
    })
  const spine = line.filter((b) => direct.has(b.members[0].id)).sort((a, b) => a.x - b.x)
  const sources = spine.map(anchors)
  // Prefer sending collateral descendants outwards when an entire couple
  // has no parents shown. This also frees the space between related couples.
  const bias = spine.map((block) => {
    const child = below.find((b) => b.members.some((m) => m.parents.includes(block.members[0].id)))
    if (!child || child.members.length !== 2) return 0
    return child.members[0].parents.includes(block.members[0].id) ? -1 : 1
  })
  const gaps: Block[][] = Array.from({ length: spine.length + 1 }, () => [])
  for (const side of line.filter((b) => !direct.has(b.members[0].id)).sort((a, b) => a.x - b.x)) {
    const x = side.x
    let best = 0,
      score = 0,
      lowest = 0
    // Moving past an anchor to our left removes a crossing. Moving past
    // one to our right adds one. Pick the closest slot when scores tie.
    for (let i = 0; i < spine.length; i++) {
      for (const source of sources[i]) score += Math.sign(source - x)
      if (score < lowest || (score === lowest && (bias[i] ? bias[i] > 0 : spine[i].x < x))) {
        best = i + 1
        lowest = score
      }
    }
    gaps[best].push(side)
  }
  line.length = 0
  for (const [i, gap] of gaps.entries()) {
    line.push(...gap)
    if (i < spine.length) line.push(spine[i])
  }
}
