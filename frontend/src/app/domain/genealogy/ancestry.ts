import { orientCouples } from './couple-order.ts'
import { asOccurrence, expandPedigree } from './occurrences.ts'
import type { Person } from '../person'
import { positionRows } from './layout.ts'
function indexChildren(people: Person[]) {
  const children = new Map<string, Person[]>()
  for (const p of people) {
    for (const id of p.parents) {
      if (!children.has(id)) children.set(id, [])
      children.get(id)!.push(p)
    }
  }

  return children
}
function ancestorDepths(root: Person, index: Map<string, Person>, limit: number) {
  // Postorder keeps shared ancestors unique, even on paths of different lengths.
  const order: Person[] = []
  const visited = new Set<string>(),
    active = new Set<string>()
  let cycle = false
  function visit(p: Person) {
    if (active.has(p.id)) cycle = true
    if (visited.has(p.id)) return
    visited.add(p.id)
    active.add(p.id)
    for (const id of p.parents) visit(index.get(id)!)
    active.delete(p.id)
    order.push(p)
  }
  visit(root)
  const depth = new Map([[root.id, 0]])
  for (const p of order.reverse()) {
    const level = depth.get(p.id)!
    for (const id of p.parents) {
      if (id !== root.id) depth.set(id, Math.max(depth.get(id) ?? 0, level + 1))
    }
  }
  const available = Math.max(...depth.values())
  if (limit > 0 && limit < available) {
    // Keep an ancestor reached by a shorter path even if another path exceeds the limit.
    const queue = [root]
    depth.clear()
    depth.set(root.id, 0)
    for (const p of queue) {
      const d = depth.get(p.id)!
      if (d >= limit) continue
      for (const id of p.parents) {
        if (depth.has(id)) continue
        depth.set(id, d + 1)
        queue.push(index.get(id)!)
      }
    }
    for (const p of order) {
      const d = depth.get(p.id)
      if (d === undefined || d >= limit) continue
      for (const id of p.parents) {
        if (id !== root.id && depth.has(id)) depth.set(id, Math.max(depth.get(id)!, d + 1))
      }
    }
  }

  return { depth, available, visited, cycle }
}
function collectRelatives(
  sources: Person[],
  children: Map<string, Person[]>,
  excluded: Set<string>,
) {
  const relatives: Person[] = []
  const queue = [...sources]
  for (const parent of queue) {
    for (const child of children.get(parent.id) ?? []) {
      if (excluded.has(child.id)) continue
      excluded.add(child.id)
      relatives.push(child)
      queue.push(child)
    }
  }
  return relatives
}

// When cousins share an ancestor through different paths, their children
// must be placed below both parents, even across different generations.
function placeRelatives(
  relatives: Person[],
  depth: Map<string, number>,
  rows: Person[][],
  younger: Person[][],
) {
  const pending = new Map(relatives.map((p) => [p.id, p]))
  function place(person: Person) {
    if (!pending.delete(person.id)) return
    for (const id of person.parents) {
      const parent = pending.get(id)
      if (parent) place(parent)
    }
    const levels = person.parents.filter((id) => depth.has(id)).map((id) => depth.get(id)!)
    const level = (levels.length ? Math.min(...levels) : 0) - 1
    depth.set(person.id, level)
    const row = level >= 0 ? rows[level] : (younger[-level - 1] ??= [])
    row.push(person)
  }
  relatives.forEach(place)
}

function includePartners(
  members: Person[],
  index: Map<string, Person>,
  children: Map<string, Person[]>,
  depth: Map<string, number>,
  rows: Person[][],
  below: number,
) {
  // Add partners last so their other relatives do not expand the tree.
  const partners = new Map<string, Person[]>()
  for (const { id, partners: unions } of members) {
    const coParents = (children.get(id) ?? [])
      .filter((child) => depth.has(child.id))
      .flatMap((child) => child.parents)
    const level = depth.get(id)!
    const added: Person[] = []
    for (const other of [...unions, ...coParents]) {
      if (depth.has(other)) continue
      depth.set(other, level)
      added.push(index.get(other)!)
    }
    if (added.length) {
      rows[below + level].push(...added)
      partners.set(id, added)
    }
  }
  return partners
}

function preparePedigree(people: Person[], root: Person, limit: number, expand: boolean) {
  const source = new Map(people.map((p) => [p.id, p]))
  const grouped = ancestorDepths(root, source, limit)
  const attempt = expand && !grouped.cycle
  const result = attempt ? expandPedigree(root, source, limit) : null
  const depth = result?.depth ?? grouped.depth
  const index = result?.index ?? source
  const originals = result?.originals ?? new Map<string, Person>()
  const visited = new Set([...grouped.visited, ...depth.keys()])
  return { ...grouped, depth, index, originals, visited, overflow: attempt && !result }
}

export function ancestry(
  people: Person[],
  root: Person,
  wide: boolean,
  limit = 0,
  cousinDepth = 0,
  expand = false,
) {
  const { depth, index, originals, available, visited, cycle, overflow } = preparePedigree(
    people,
    root,
    limit,
    expand,
  )
  const children = indexChildren([...index.values()])
  const highest = Math.max(...depth.values())
  const rows: Person[][] = Array.from({ length: highest + 1 }, () => [])
  for (const [id, d] of depth) rows[d].push(index.get(id)!)

  const younger: Person[][] = []
  const order = wide ? collectRelatives([root], children, new Set(visited)) : []
  const descendants = new Set(order.map((p) => p.id))
  const from = cousinDepth ? Math.min(highest, cousinDepth) : highest
  const collateral = wide
    ? collectRelatives(
        rows.slice(1, from + 1).flat(),
        children,
        new Set([...visited, ...descendants]),
      )
    : []
  placeRelatives([...collateral, ...order], depth, rows, younger)
  const below = younger.length
  const chartRows = [...younger.reverse(), ...rows]
  // Give direct descendants priority when a partner belongs to several branches.
  const partners = wide
    ? includePartners([root, ...order, ...collateral], index, children, depth, chartRows, below)
    : new Map<string, Person[]>()
  const chart = positionRows({
    rows: chartRows,
    partners,
    root,
    direct: visited,
    depth,
    below,
    descendants,
  })
  return orientCouples(
    {
      ...chart,
      nodes: chart.nodes.map((node) => asOccurrence(node, originals)),
      overflow,
      highest,
      available,
      below,
      cycle,
    },
    root.id,
  )
}
