import type { Person } from '../person'
import { dateKey } from '../history.ts'
import type { Block } from './family-order'

export function compareBirths(a: Person, b: Person) {
  return dateKey(a.birth.trim()) - dateKey(b.birth.trim())
}

type Child = { person: Person; block: Block }

function siblingGroups(line: Block[], position: Map<string, number>) {
  const groups = new Map<string, Child[]>()
  for (const block of line) {
    for (const person of block.members) {
      if (!person.parents.some((id) => position.has(id))) continue
      const key = JSON.stringify([...person.parents].sort())
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push({ person, block })
    }
  }
  return groups.values()
}

// A couple can belong to two sibling groups. Move the entire block and
// honour both sets of older siblings before placing it.
function olderSiblings(line: Block[], position: Map<string, number>, spread: boolean) {
  const before = new Map<Block, Block[]>()
  for (const group of siblingGroups(line, position)) {
    if (group.length < 2) continue
    const edge = (c: Child) => {
      if (!spread) return 0
      const relatives = c.block.members.filter((p) => p.parents.some((id) => position.has(id)))
      if (relatives.length < 2) return 0
      return relatives[0] === c.person ? 1 : -1
    }
    group.sort((a, b) => edge(a) - edge(b) || compareBirths(a.person, b.person))
    for (let i = 1; i < group.length; i++) {
      const younger = group[i].block
      const older = group[i - 1].block
      if (older === younger) continue
      if (!before.has(younger)) before.set(younger, [])
      before.get(younger)!.push(older)
    }
  }
  return before
}

function origins(block: Block, position: Map<string, number>) {
  return block.members.flatMap((person) => {
    const xs = person.parents.filter((id) => position.has(id)).map((id) => position.get(id)!)
    return xs.length ? [(Math.min(...xs) + Math.max(...xs)) / 2] : []
  })
}

// Compare both directions locally. Equal costs keep the chronological order.
function untangle(line: Block[], position: Map<string, number>, fixed: (block: Block) => boolean) {
  const sources = new Map(line.map((b) => [b, origins(b, position)]))
  for (let i = 1; i < line.length; i++) {
    for (let j = i; j > 0; j--) {
      const a = line[j - 1],
        b = line[j]
      if (fixed(a) && fixed(b)) break
      let gain = 0
      for (const left of sources.get(a)!)
        for (const right of sources.get(b)!) gain += Math.sign(left - right)
      if (gain <= 0) break
      line[j - 1] = b
      line[j] = a
    }
  }
}

export function orderSiblings(
  line: Block[],
  fixed: (block: Block) => boolean,
  position: Map<string, number>,
  spread: boolean,
) {
  const before = olderSiblings(line, position, spread)
  if (line.length < 2) return
  const placed = new Set<Block>()
  const ordered: Block[] = []
  function place(block: Block) {
    if (placed.has(block)) return
    placed.add(block)
    for (const older of before.get(block) ?? []) place(older)
    ordered.push(block)
  }
  line.forEach(place)
  if (spread) untangle(ordered, position, fixed)
  // Reuse the reserved positions in increasing order for shared ancestors.
  const anchors = line.filter(fixed).map((block) => block.x)
  let index = 0
  for (const [i, block] of ordered.entries()) {
    if (fixed(block)) block.x = anchors[index++]
    line[i] = block
  }
}

// For highly intertwined families keep the reserved couple positions and
// sort only siblings that share a contiguous stretch of the same row.
export function sortAdjacentSiblings(line: Block[], fixed: (block: Block) => boolean) {
  const key = (block: Block) =>
    fixed(block) ? null : JSON.stringify([...block.members[0].parents].sort())
  for (let i = 0; i < line.length;) {
    const parents = key(line[i])
    let end = i + 1
    while (parents && end < line.length && key(line[end]) === parents) end++
    if (end > i + 1) {
      const ordered = line.slice(i, end).sort((a, b) => compareBirths(a.members[0], b.members[0]))
      for (let j = i; j < end; j++) line[j] = ordered[j - i]
    }
    i = end
  }
}
