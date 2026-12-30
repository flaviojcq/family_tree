import { leftPartners, minimumColumn } from './couple-order.ts'
import { height, radius } from './geometry.ts'
import type { TreeOccurrence } from './occurrences'
import type { FamilyLink } from './square-links'

type Layout = { nodes: TreeOccurrence[]; width: number; center: number }
type Column = { x: number; radius: number; top: number; bottom: number; start: number; end: number }

function clearance(a: Column, b: Column) {
  if (a.end <= b.start || b.end <= a.start) return 0
  if (a.bottom >= b.top && b.bottom >= a.top) return a.radius + b.radius + 6
  const aBlocked = a.top < b.end && a.bottom > b.start
  const bBlocked = b.top < a.end && b.bottom > a.start
  return Math.max(aBlocked ? a.radius + 9 : 0, bBlocked ? b.radius + 9 : 0, 12)
}

// Keep the left-to-right order. Reserve each vertical drop up to its bar,
// pushing following cards only as far as needed to leave the column free.
export function spaceColumns<T extends Layout>(chart: T, links: FamilyLink[], focus: string): T {
  const starts = new Map<string, number>()
  const ends = new Map<string, number>()
  for (const link of links) {
    for (const arm of link.arms) starts.set(arm.id, link.split)
    if (link.parents.length === 1) ends.set(link.parents[0], link.split)
  }
  const left = leftPartners(chart.nodes)
  const columns: Column[] = []
  const moved = new Map<string, number>()
  let width = chart.width
  for (const node of [...chart.nodes].sort((a, b) => a.x - b.x || a.y - b.y)) {
    const top = node.y - height(node)
    const col = {
      end: Math.max(node.y + height(node), ends.get(node.key) ?? 0),
      x: minimumColumn(node, left.get(node.key), moved),
      radius: radius(node),
      top,
      bottom: node.y + height(node),
      start: starts.get(node.key) ?? top,
    }
    for (const prev of columns) {
      const gap = clearance(prev, col)
      if (gap) col.x = Math.max(col.x, prev.x + gap)
    }
    if (col.x > node.x + 0.001) {
      moved.set(node.key, col.x)
      width = Math.max(width, col.x + col.radius + 20)
    }
    columns.push(col)
  }
  if (!moved.size) return chart
  const nodes = chart.nodes.map((n) => (moved.has(n.key) ? { ...n, x: moved.get(n.key)! } : n))
  return { ...chart, nodes, width, center: moved.get(focus) ?? chart.center }
}
