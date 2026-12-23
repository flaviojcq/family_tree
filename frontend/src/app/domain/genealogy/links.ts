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
function siblingBars(families: Family[], { levels, rails }: ReturnType<typeof makeRouter>) {
  const corridors = new Map<number, number[]>()
  const bars = families.map(({ parents, kids }, i) => {
    const source = (parents[0].x + parents.at(-1)!.x) / 2
    const y = Math.max(...parents.map((p) => p.y))
    if (!corridors.has(y)) corridors.set(y, [])
    corridors.get(y)!.push(i)
    const next = levels.find((row) => row > y)
    const drops = kids.filter((k) => k.y === next).map((k) => k.x)
    return {
      source,
      drops,
      left: Math.min(source, ...drops),
      right: Math.max(source, ...drops),
      rank: 0,
      y,
      next,
    }
  })
  const splits: number[] = []
  for (const [y, ids] of corridors) {
    const heights = rails(
      y,
      ids.map((i) => bars[i]),
    )
    ids.forEach((id, i) => (splits[id] = heights[i]))
  }

  return { bars, splits }
}
const blue = '#276e9b',
  ochre = '#b36029',
  green = '#23755e'

function branchColors(nodes: Card[], root: Person, byId: Map<string, Card>) {
  // Keep the same colour throughout each side, including cousin branches.
  const colors = new Map<string, string>()
  function paint(id: string, color: string) {
    if (colors.has(id)) return
    colors.set(id, color)
    byId.get(id)?.person.parents.forEach((p) => paint(p, color))
  }
  const seed = nodes.filter((n) => root.parents.includes(n.person.id)).sort((a, b) => a.x - b.x)
  seed.forEach((n, i) => paint(n.person.id, i ? ochre : blue))

  return colors
}
type Bar = ReturnType<typeof siblingBars>['bars'][number]
function drawFamily(
  { parents, kids }: Family,
  bar: Bar,
  split: number,
  color: string,
  nodes: Card[],
  { route, bounds }: ReturnType<typeof makeRouter>,
) {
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
  return { parents: parents.map((p) => p.person.id), arms, color, trunk, stem, x, jointY, split }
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
export function familyLinks(nodes: Card[], root: Person) {
  const router = makeRouter(nodes)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  const families = familiesByGeneration(nodes, byId)
  const colors = branchColors(nodes, root, byId)
  const rootY = byId.get(root.id)!.y
  const partners = nodes.filter((n) => n.y === rootY && root.partners.includes(n.person.id))
  const firstX = Math.min(byId.get(root.id)!.x, ...partners.map((n) => n.x))
  const { bars, splits } = siblingBars(families, router)
  const links = families.map(({ parents, kids }, i) => {
    const left = parents[0],
      right = parents.at(-1)!

    const own = kids.some((k) => k.person.id === root.id)
    const color =
      partners.length && kids[0].y === rootY
        ? kids[0].x === firstX
          ? blue
          : ochre
        : own || kids[0].y > rootY
          ? green
          : (colors.get(kids[0].person.id) ??
            colors.get(left.person.id) ??
            colors.get(right.person.id) ??
            green)
    for (const k of kids) colors.set(k.person.id, color)

    return drawFamily({ parents, kids }, bars[i], splits[i], color, nodes, router)
  })
  const paired = new Set<string>()
  const key = (a: string, b: string) => JSON.stringify([a, b].sort())
  for (const link of links)
    for (const a of link.parents) for (const b of link.parents) paired.add(key(a, b))
  for (const node of nodes) {
    if (node.y < rootY || node.side || (node.y === rootY && node.person.id !== root.id)) continue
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
