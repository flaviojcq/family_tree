import type { Card } from './geometry'

type Span = { left: number; right: number }
function countIntersections(spans: Span[]) {
  spans.sort((a, b) => a.left - b.left)
  let count = 0
  for (const [i, span] of spans.entries()) {
    for (let j = i + 1; j < spans.length && spans[j].left < span.right + 1; j++) count++
  }
  return count
}

// A shared horizontal segment can look like a false union. Count each
// pair of families whose connectors occupy the same interval on a row.
export function countConflicts(nodes: Card[]) {
  const index = new Map(nodes.map((node) => [node.person.id, node]))
  const rows = new Map<number, Map<string, Span>>()
  for (const child of nodes) {
    const parents = child.person.parents
      .map((id) => index.get(id))
      .filter((p): p is Card => !!p && p.y < child.y)
    if (!parents.length) continue
    const y = Math.max(...parents.map((p) => p.y))
    if (!rows.has(y)) rows.set(y, new Map())
    const families = rows.get(y)!
    const key = JSON.stringify(parents.map((p) => p.person.id).sort())
    const xs = parents.map((p) => p.x)
    const source = (Math.min(...xs) + Math.max(...xs)) / 2
    const span = families.get(key) ?? { left: source, right: source }
    span.left = Math.min(span.left, child.x)
    span.right = Math.max(span.right, child.x)
    families.set(key, span)
  }
  let conflicts = 0
  for (const row of rows.values()) conflicts += countIntersections([...row.values()])
  return conflicts
}
