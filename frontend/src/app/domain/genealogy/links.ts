import { squareLinks, siblingBar, type FamilyLink } from './square-links.ts'
import type { TreeOccurrence } from './occurrences.ts'
import type { Person } from '../person'
import { type Card, halfHeight, radius, height } from './geometry.ts'
import { makeRouter, type LinkStyle } from './router.ts'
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
function drawFamily(
  { parents, kids }: Family,
  nodes: Card[],
  { route, bounds }: ReturnType<typeof makeRouter>,
) {
  const left = parents[0],
    right = parents.at(-1)!
  const x = (left.x + right.x) / 2
  const y = Math.max(...parents.map((p) => p.y))
  const split = y + bounds.get(y)! + 14
  const simple =
    parents.length === 2 &&
    left.y === right.y &&
    !nodes.some((n) => n.y === y && n.x > left.x && n.x < right.x)
  const jointY = simple ? y : parents.length === 1 ? y + height(left) : split
  let trunk = ''
  if (simple) trunk = 'M' + (left.x + radius(left)) + ' ' + y + ' H' + (right.x - radius(right))
  else if (parents.length > 1) {
    for (const p of parents) trunk += route(p.x, p.y + height(p), p.x, jointY) + ' H' + x
  }
  trunk += ` M${x} ${jointY} V${split}`
  const arms = kids.map((k) => ({
    id: k.person.id,
    d: route(x, split, k.x, k.y - bounds.get(k.y)! - 9) + ` V${k.y - height(k)}`,
  }))
  return {
    parents: parents.map((p) => p.person.id),
    arms,
    color: green,
    trunk,
    x,
    jointY,
    split,
  }
}
function joinPartners(nodes: Card[], focus: Card, partner: Card) {
  const [a, b] = focus.x < partner.x ? [focus, partner] : [partner, focus]
  const adjacent = !nodes.some((n) => n.y === focus.y && n.x > a.x && n.x < b.x)
  const y = adjacent ? focus.y : focus.y + halfHeight * (focus.size ?? 1) + 11
  const trunk = adjacent
    ? 'M' + (a.x + radius(a)) + ' ' + y + ' H' + (b.x - radius(b))
    : 'M' + a.x + ' ' + (a.y + height(a)) + ' V' + y + ' H' + b.x + ' V' + (b.y + height(b))
  return {
    parents: [focus.person.id, partner.person.id],
    arms: [],
    color: green,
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
export function familyLinks(
  cards: Card[],
  root: Person,
  style: LinkStyle = 'curved',
): FamilyLink[] {
  const nodes = cards.map(routingCard)
  const router = makeRouter(nodes)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  const families = familiesByGeneration(nodes, byId)
  const rootY = byId.get(root.id)!.y
  const links = families.map((family) => drawFamily(family, nodes, router))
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
  return style === 'square' ? squareLinks(nodes, links) : links
}

// Highlight only the arms belonging to the selected lineage.
export function lineagePath(link: FamilyLink, ids: Set<string>) {
  const arms = link.arms.filter((arm) => ids.has(arm.id))
  if (!arms.length) return ''
  const trunk =
    link.stem === undefined ? link.trunk : link.stem + siblingBar(link.x, link.split, arms)
  return [trunk, ...arms.map((arm) => arm.d)].join(' ')
}
