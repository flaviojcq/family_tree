import type { Block } from './family-order'
import type { Person } from '../person'
export type Constraint = { prev: Block; distance: number }
type Locked = (block: Block) => boolean
export function alignAnchors(
  blocks: Block[][],
  fixed: Locked,
  constraints: Map<Block, Constraint>,
) {
  // Insert any extra width needed for cousins across the whole pedigree.
  // Never slide a couple independently into another branch's space.
  let extra = 0
  const anchors = blocks
    .flat()
    .filter(fixed)
    .sort((a, b) => a.x - b.x)
  // All centre dividers must move together with the focus and its parents.
  for (let i = 0; i < anchors.length;) {
    const x = anchors[i].x
    let end = i
    while (end < anchors.length && anchors[end].x === x) {
      const c = constraints.get(anchors[end++])
      if (c) extra = Math.max(extra, c.prev.x + c.distance - x)
    }
    while (i < end) anchors[i++].x += extra
  }
}
export function rowFitter(
  blocks: Block[][],
  distances: number[][],
  fixed: Locked,
  parentCenter: (p: Person) => number,
  record: (b: Block) => void,
) {
  return function fitRow(d: number, lock: boolean) {
    const line = blocks[d]
    const minimum = distances[d]
    const groups: { start: number; end: number; weight: number; shift: number; locked: boolean }[] =
      []
    for (const [i, block] of line.entries()) {
      if (!fixed(block)) block.x = parentCenter(block.members[0])
      let g = {
        start: i,
        end: i,
        weight: 1,
        shift: block.x - minimum[i],
        locked: lock && fixed(block),
      }
      while (groups.length && groups.at(-1)!.shift > g.shift) {
        const a = groups.pop()!
        const total = g.weight + a.weight
        g = {
          start: a.start,
          end: i,
          weight: total,
          locked: a.locked || g.locked,
          shift: a.locked
            ? a.shift
            : g.locked
              ? g.shift
              : (a.weight * a.shift + g.weight * g.shift) / total,
        }
      }
      groups.push(g)
    }
    for (const g of groups) {
      for (let i = g.start; i <= g.end; i++) {
        const block = line[i]
        const x = minimum[i] + g.shift
        record({ ...block, x })
      }
    }
  }
}
