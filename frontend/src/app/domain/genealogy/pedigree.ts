import type { Person } from '../person'
import type { Block } from './family-order'
import { sideWidth } from './geometry.ts'
export const siblingGap = 14
const pitch = sideWidth + siblingGap
export const branchGap = (rowsAbove: number) => 22 + Math.min(24, rowsAbove * 4)
export function reserveBranches(
  rows: Person[][],
  base: Block,
  above: Map<string, Block>,
  scale: (row: number) => number,
) {
  const highest = rows.length - 1
  // Reserve the entire horizontal span of each branch across generations.
  // Empty branches keep their side of the couple without creating phantom nodes.
  type Extent = { left: number; right: number }
  const childrenCount = new Map<string, number>()
  for (const row of rows)
    for (const person of row) {
      for (const id of person.parents) childrenCount.set(id, (childrenCount.get(id) ?? 0) + 1)
    }
  const offsets = new Map<Block, number>()
  function measure(block: Block): Extent {
    const familySize = Math.max(...block.members.map((p) => childrenCount.get(p.id) ?? 0))
    const radius = Math.max(block.width, familySize * pitch * scale(block.level - 1)) / 2
    const extent = { left: -radius, right: radius }
    const gutter = branchGap(highest - block.level - 1)
    for (const [i, person] of block.members.entries()) {
      const parent = above.get(person.id)
      if (!parent) continue
      const shape = measure(parent)
      let shift = 0
      if (block.members.length > 1) {
        shift =
          i === 0
            ? -gutter / 2 - shape.right
            : (i === 1 ? gutter / 2 : extent.right + gutter) - shape.left
      }
      offsets.set(parent, shift)
      extent.left = Math.min(extent.left, shape.left + shift)
      extent.right = Math.max(extent.right, shape.right + shift)
    }
    return extent
  }
  function place(block: Block, x: number) {
    block.x = x
    for (const p of block.members) {
      const parent = above.get(p.id)
      if (parent) place(parent, x + offsets.get(parent)!)
    }
  }
  measure(base)
  place(base, 0)
}
