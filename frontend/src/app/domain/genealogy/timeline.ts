import { freeColumn, orientCouples } from './couple-order.ts'
import { squareLinks } from './square-links.ts'
import { connector, type LinkStyle } from './router.ts'
import { height, radius } from './geometry.ts'
import type { TreeOccurrence } from './occurrences'
import type { familyLinks } from './links'

import { birthYear, timelineYears } from './timeline-years.ts'
import type { Person } from '../person'
export { birthYear }
export const yearSpacing = 12

export function timelineLayout(
  nodes: TreeOccurrence[],
  width: number,
  focus: string,
  today = new Date().getFullYear(),
  people?: Person[],
  spacing = 1,
) {
  const dates = timelineYears(nodes, today, people)
  const first = Math.min(today, ...dates)
  const last = Math.max(today, ...dates)
  const projected = nodes.map((node, i) => ({
    ...node,
    y: 100 + (dates[i] - first) * yearSpacing * spacing,
  }))
  const placed: TreeOccurrence[] = []
  const priority = (n: TreeOccurrence) => (n.key === focus ? 0 : birthYear(n) ? 1 : 2)
  for (const n of [...projected].sort((a, b) => priority(a) - priority(b) || a.x - b.x)) {
    n.x = freeColumn(n, placed, width)
    placed.push(n)
  }
  const root = projected.find((n) => n.key === focus)!
  return orientCouples(
    {
      nodes: projected,
      width: Math.max(width, ...placed.map((n) => n.x + radius(n) + 8)),
      height: 200 + (last - first) * yearSpacing * spacing,
      focusY: root.y,
      center: root.x,
      axis: { first, today, spacing },
    },
    focus,
  )
}

export function timelineLinks(
  nodes: TreeOccurrence[],
  links: ReturnType<typeof familyLinks>,
  style: LinkStyle = 'curved',
) {
  if (style === 'square') return squareLinks(nodes, links, true)
  const index = new Map(nodes.map((n) => [n.key, n]))
  return links.map((link) => {
    const parents = link.parents.map((id) => index.get(id)!)
    const [a, ...others] = parents.sort((a, b) => a.x - b.x)
    const b = others.at(-1) ?? a
    const x = a === b ? a.x : (a.x + radius(a) + b.x - radius(b)) / 2
    const jointY = a === b ? a.y + height(a) : (a.y + b.y) / 2
    const stem = a === b ? '' : parents.map((p) => `M${p.x} ${p.y} L${x} ${jointY}`).join(' ')
    const bottom = Math.max(...parents.map((p) => p.y + height(p))) + 12
    const arms = link.arms.map(({ id }) => {
      const child = index.get(id)!
      const end = child.y - height(child)
      const start = end > bottom ? bottom : jointY
      return {
        id,
        d: `M${x} ${jointY} V${start}` + connector(x, start, child.x, end),
      }
    })
    return { ...link, x, jointY, split: jointY, trunk: stem, arms }
  })
}
