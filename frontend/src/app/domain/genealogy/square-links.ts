import { height, radius, halfHeight, nodeScale, type Card } from './geometry.ts'
import type { TreeOccurrence } from './occurrences'

export interface FamilyLink {
  parents: string[]
  arms: { id: string; d: string; x?: number }[]
  color: string
  trunk: string
  stem?: string
  x: number
  jointY: number
  split: number
}

export function siblingBar(x: number, y: number, arms: FamilyLink['arms']) {
  const columns = arms.map((arm) => arm.x ?? x)
  const left = Math.min(x, ...columns),
    right = Math.max(x, ...columns)
  return left === right ? '' : ` M${left} ${y} H${right}`
}

function jointColumn(left: Card, right: Card, nodes: Card[], from: number, to: number) {
  const min = left.x + radius(left) + 4,
    max = right.x - radius(right) - 4
  const center = (min + max) / 2
  const bands = nodes
    .filter(
      (n) =>
        n.y + height(n) > from &&
        n.y - height(n) < to &&
        n.x + radius(n) > min &&
        n.x - radius(n) < max,
    )
    .map((n) => [n.x - radius(n) - 6, n.x + radius(n) + 6])
  return (
    [center, ...bands.flat()]
      .filter((x) => x >= min && x <= max && !bands.some(([a, b]) => x > a && x < b))
      .sort((a, b) => Math.abs(a - center) - Math.abs(b - center))[0] ?? center
  )
}

function couple(parents: Card[], nodes: Card[], timeline: boolean, end: number) {
  const first = parents[0],
    last = parents.at(-1)!
  if (first === last) {
    const bottom = first.y + height(first)
    return {
      x: first.x,
      jointY: timeline && end <= bottom ? first.y - height(first) : bottom,
      union: '',
    }
  }
  const x = timeline
    ? jointColumn(first, last, nodes, Math.min(first.y, last.y), end)
    : (first.x + radius(first) + last.x - radius(last)) / 2
  const jointY = Math.max(...parents.map((p) => p.y))
  const blocked =
    !timeline &&
    (first.y !== last.y || nodes.some((n) => n.y === jointY && n.x > first.x && n.x < last.x))
  if (blocked) {
    const y = Math.max(...parents.map((p) => p.y + halfHeight * nodeScale(p))) + 11
    const union =
      parents.map((p) => `M${p.x} ${p.y + height(p)} V${y}`).join(' ') +
      ` M${first.x} ${y} H${last.x}`
    return { x, jointY: y, union }
  }
  const union =
    first.y === last.y
      ? `M${first.x + radius(first)} ${jointY} H${last.x - radius(last)}`
      : parents.map((p) => `M${p.x} ${p.y} H${x} V${jointY}`).join(' ')
  return { x, jointY, union }
}

type Bar = { left: number; right: number; y: number }
function timelineBar(
  nodes: Card[],
  bars: Bar[],
  left: number,
  right: number,
  low: number,
  high: number,
) {
  const mid = (low + high) / 2
  if (high <= low) return high
  const bands = nodes
    .filter(
      (n) =>
        n.x + radius(n) + 6 > left &&
        n.x - radius(n) - 6 < right &&
        n.y + height(n) + 7 > low &&
        n.y - height(n) - 7 < high,
    )
    .map((n) => [n.y - height(n) - 7, n.y + height(n) + 7])
  for (const bar of bars)
    if (bar.right + 8 > left && bar.left - 8 < right) bands.push([bar.y - 10, bar.y + 10])
  const candidates = [mid, low, high, ...bands.flat()].filter((y) => y >= low && y <= high)
  let best = mid,
    score = Infinity
  for (const y of candidates) {
    const hits = bands.filter(([top, bottom]) => y > top && y < bottom).length
    const cost = hits * (high - low + 1) + Math.abs(y - mid)
    if (cost < score) {
      best = y
      score = cost
    }
    if (!cost) break
  }
  return best
}

function barHeight(
  parents: Card[],
  kids: Card[],
  nodes: Card[],
  rows: Map<number, number>,
  timeline: boolean,
  x: number,
  bars: Bar[],
) {
  const top = Math.max(...parents.map((p) => p.y + (timeline ? height(p) : rows.get(p.y)!)))
  const bottom = Math.min(...kids.map((k) => k.y - (timeline ? height(k) : rows.get(k.y)!)))
  if (timeline) {
    const xs = [x, ...kids.map((k) => k.x)]
    const left = Math.min(...xs),
      right = Math.max(...xs)
    // An inconsistent date can put a child on the parent's row. Keep the
    // dates intact and put the shared bar above both cards in that case.
    const high =
      bottom <= Math.max(...parents.map((p) => p.y)) || (parents.length === 1 && bottom <= top)
        ? Math.min(bottom, ...parents.map((p) => p.y - height(p))) - 7
        : bottom - 7
    const low = parents.length === 1 ? top + 7 : Math.max(...parents.map((p) => p.y)) + 8
    const y = timelineBar(nodes, bars, left, right, low, high)
    bars.push({ left, right, y })
    return y
  }
  const next = Array.from(rows, ([y, h]) => y - h).filter((edge) => edge > top)
  return (top + Math.min(bottom, ...next)) / 2
}

// A family has one stem and at most one horizontal bar, even across birth years.
export function squareLinks(
  nodes: (Card | TreeOccurrence)[],
  links: FamilyLink[],
  timeline = false,
): FamilyLink[] {
  const index = new Map(nodes.map((n) => ['key' in n ? n.key : n.person.id, n]))
  const rows = new Map(nodes.map((n) => [n.y, halfHeight * nodeScale(n)]))
  const bars: Bar[] = []
  return links.map((link) => {
    const parents = link.parents.map((id) => index.get(id)!).sort((a, b) => a.x - b.x)
    const kids = link.arms.map((a) => index.get(a.id)!)
    const end = kids.length
      ? Math.min(...kids.map((k) => k.y - height(k)))
      : Math.max(...parents.map((p) => p.y))
    const { x, jointY, union } = couple(parents, nodes, timeline, end)
    if (!link.arms.length) return { ...link, x, jointY, split: jointY, trunk: union }
    const split = barHeight(parents, kids, nodes, rows, timeline, x, bars)
    const stem = union + ` M${x} ${jointY} V${split}`
    const arms = kids.map((k, i) => ({
      id: link.arms[i].id,
      x: k.x,
      d: `M${k.x} ${split} V${k.y - height(k)}`,
    }))
    return { ...link, x, jointY, split, stem, arms, trunk: stem + siblingBar(x, split, arms) }
  })
}
