import type { TreeOccurrence } from './occurrences'
import { height, radius } from './geometry.ts'

// Keep each original column unless two cards now occupy the same space.
export function freeColumn(
  node: TreeOccurrence,
  placed: TreeOccurrence[],
  width: number,
  minimum = 0,
) {
  const r = radius(node)
  const blocked = placed
    .filter((p) => Math.abs(p.y - node.y) < height(p) + height(node) + 6)
    .map((p) => ({ left: p.x - radius(p) - r - 6, right: p.x + radius(p) + r + 6 }))
    .sort((a, b) => a.left - b.left)
  let left = node.x,
    right = node.x
  for (const band of blocked) if (right > band.left && right < band.right) right = band.right
  for (const band of blocked.reverse()) if (left > band.left && left < band.right) left = band.left
  if (left < Math.max(minimum, r + 8)) return right
  return right > width - r - 8 || node.x - left <= right - node.x ? left : right
}

// Use occurrence keys for shared ancestors. A common child also defines a
// couple when an archive contains no separate entry for the partnership.
export function leftPartners(nodes: TreeOccurrence[]) {
  const byKey = new Map(nodes.map((n) => [n.key, n]))
  const left = new Map<string, Set<TreeOccurrence>>()
  function register(a: TreeOccurrence, b: TreeOccurrence | undefined) {
    if (!b) return
    const [man, woman] = a.person.sex === 'M' ? [a, b] : [b, a]
    if (man.person.sex !== 'M' || woman.person.sex !== 'F') return
    if (!left.has(woman.key)) left.set(woman.key, new Set())
    left.get(woman.key)!.add(man)
  }
  for (const n of nodes) {
    if (n.key === n.person.id) for (const id of n.person.partners ?? []) register(n, byKey.get(id))
    for (const id of n.parentKeys) {
      const parent = byKey.get(id)
      if (parent?.person.sex === 'M')
        for (const other of n.parentKeys) register(parent, byKey.get(other))
    }
  }
  return left
}

export function minimumColumn(
  node: TreeOccurrence,
  partners: Set<TreeOccurrence> | undefined,
  shifted?: Map<string, number>,
) {
  let x = node.x
  if (partners)
    for (const p of partners)
      x = Math.max(x, (shifted?.get(p.key) ?? p.x) + radius(p) + radius(node) + 6)
  return x
}

// Separate blocks can meet through another union or across generations.
// Correct only inverted or overlapping pairs and leave unrelated cards in place.
export function orientCouples<T extends { nodes: TreeOccurrence[]; width: number; center: number }>(
  chart: T,
  focus: string,
): T {
  const left = leftPartners(chart.nodes)
  let width = chart.width,
    center = chart.center
  const nodes = [...chart.nodes]
  for (const [i, n] of nodes.entries()) {
    const x = minimumColumn(n, left.get(n.key))
    if (x <= n.x + 0.001) continue
    const moved = { ...n, x }
    moved.x = freeColumn(
      moved,
      nodes.filter((other) => other !== n),
      width,
      x,
    )
    nodes[i] = moved
    width = Math.max(width, moved.x + radius(moved) + 20)
    if (n.key === focus) center = moved.x
  }
  return { ...chart, nodes, width, center }
}
