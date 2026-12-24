import type { TreeOccurrence } from './occurrences.ts'
import type { Person } from '../person'
import { type Card, halfHeight, radius, height } from './geometry.ts'
import { makeRouter } from './router.ts'
type Family = { parents: Card[]; kids: Card[] }
function familiesByGeneration(nodes: Card[], byId: Map<string, Card>) {
  const groups = new Map<string, Family>()
  for (const child of nodes) {
    const parents = child.person.parents
      .map((id) => byId.get(id))
      .filter((p): p is Card => !!p && p.y < child.y)
      .sort((a, b) => a.x - b.x)
    if (!parents.length) continue
    // Children of shared ancestors may be displayed on different levels.
    // Draw the union once and route each child to its own row.
    const key = JSON.stringify(parents.map((p) => p.person.id))
    if (!groups.has(key)) groups.set(key, { parents, kids: [] })
    groups.get(key)!.kids.push(child)
  }
  for (const group of groups.values()) group.kids.sort((a, b) => a.y - b.y)
  const families = [...groups.values()].sort((a, b) => a.kids[0].y - b.kids[0].y)
  return families
}
const green = '#78978b'
function siblingBar({ parents, kids }: Family, router: ReturnType<typeof makeRouter>) {
  const source = (parents[0].x + parents.at(-1)!.x) / 2
  const y = Math.max(...parents.map((p) => p.y))
  const next = router.levels.find((level) => level > y)!
  const drops = kids.filter((k) => k.y === next).map((k) => k.x)
  const split = (y + router.bounds.get(y)! + next - router.bounds.get(next)!) / 2
  return {
    source,
    y,
    next,
    split,
    left: Math.min(source, ...drops),
    right: Math.max(source, ...drops),
  }
}
type Bar = ReturnType<typeof siblingBar>
function drawFamily(
  { parents, kids }: Family,
  bar: Bar,

  nodes: Card[],
  { route, bounds }: ReturnType<typeof makeRouter>,
) {
  const { split } = bar
  const left = parents[0],
    right = parents.at(-1)!
  const { source: x, y, next, left: min, right: max } = bar
  const simple =
    parents.length === 2 &&
    left.y === right.y &&
    !nodes.some((n) => n.y === y && n.x > left.x && n.x < right.x)
  const jointY = simple ? y : parents.length === 1 ? y + height(left) : y + bounds.get(y)! + 14
  let trunk = ''
  if (simple) trunk = 'M' + (left.x + radius(left)) + ' ' + y + ' H' + (right.x - radius(right))
  else if (parents.length > 1) {
    for (const p of parents) trunk += route(p.x, p.y + height(p), p.x, jointY) + ' H' + x
  }
  // Only the next generation joins the horizontal sibling bar.
  // Longer links must pass through a free lane on every intervening row.

  trunk += 'M' + x + ' ' + jointY + ' V' + split
  const stem = trunk
  if (min !== max) trunk += ' M' + min + ' ' + split + ' H' + max
  const arms = kids.map((k) => ({
    id: k.person.id,
    startX: k.y === next ? k.x : x,
    d:
      k.y === next
        ? 'M' + k.x + ' ' + split + ' V' + (k.y - height(k))
        : route(x, split, k.x, k.y - bounds.get(k.y)!) + (k.side ? ' V' + (k.y - height(k)) : ''),
  }))
  return {
    parents: parents.map((p) => p.person.id),
    arms,
    color: green,
    trunk,
    stem,
    x,
    jointY,
    split,
  }
}
function joinPartners(nodes: Card[], focus: Card, partner: Card) {
  const [a, b] = focus.x < partner.x ? [focus, partner] : [partner, focus]
  const adjacent = !nodes.some((n) => n.y === focus.y && n.x > a.x && n.x < b.x)
  const y = adjacent ? focus.y : focus.y + halfHeight + 11
  const trunk = adjacent
    ? 'M' + (a.x + radius(a)) + ' ' + y + ' H' + (b.x - radius(b))
    : 'M' + a.x + ' ' + (a.y + height(a)) + ' V' + y + ' H' + b.x + ' V' + (b.y + height(b))
  return {
    parents: [focus.person.id, partner.person.id],
    arms: [],
    color: green,
    stem: trunk,
    trunk,
    x: (a.x + b.x) / 2,
    jointY: y,
    split: y,
  }
}
function routingCard(node: Card | TreeOccurrence): Card {
  if (!('key' in node)) return node
  return { ...node, person: { ...node.person, id: node.key, parents: node.parentKeys } }
}
export function familyLinks(cards: Card[], root: Person) {
  const nodes = cards.map(routingCard)
  const router = makeRouter(nodes)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  const families = familiesByGeneration(nodes, byId)
  const rootY = byId.get(root.id)!.y
  const links = families.map((family) =>
    drawFamily(family, siblingBar(family, router), nodes, router),
  )
  const paired = new Set<string>()
  const key = (a: string, b: string) => JSON.stringify([a, b].sort())
  for (const link of links)
    for (const a of link.parents) for (const b of link.parents) paired.add(key(a, b))
  for (const node of nodes) {
    if (!node.side && node.y <= rootY && node.person.id !== root.id) continue
    for (const id of node.person.partners) {
      const partner = byId.get(id)
      const pair = key(node.person.id, id)
      if (!partner || partner.y !== node.y || paired.has(pair)) continue
      paired.add(pair)
      links.push(joinPartners(nodes, node, partner))
    }
  }
  return links
}

type FamilyLink = ReturnType<typeof familyLinks>[number]

// Highlight only the part of the sibling bar needed by the selected lineage.
export function lineagePath(link: FamilyLink, ids: Set<string>) {
  const arms = link.arms.filter((arm) => ids.has(arm.id))
  if (!arms.length) return ''
  const starts = arms.map((arm) => arm.startX)
  const left = Math.min(link.x, ...starts)
  const right = Math.max(link.x, ...starts)
  const bar = left === right ? '' : 'M' + left + ' ' + link.split + ' H' + right
  return [link.stem, bar, ...arms.map((arm) => arm.d)].join(' ')
}
