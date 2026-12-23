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
function descendantOrder(
  root: Person,
  children: Map<string, Person[]>,
  depth: Map<string, number>,
) {
  // A child reached through two branches must sit below both parents.
  const seen = new Set(depth.keys())
  const order: Person[] = []
  function visit(parent: Person) {
    for (const child of children.get(parent.id) ?? []) {
      if (seen.has(child.id)) continue
      seen.add(child.id)
      visit(child)
      order.push(child)
    }
  }
  visit(root)
  return order.reverse()
}

function placeDescendants(order: Person[], depth: Map<string, number>, younger: Person[][]) {
  // A co-parent may also belong to a deeper collateral branch.
  for (const child of order) {
    const level = Math.min(...child.parents.map((id) => depth.get(id) ?? 0)) - 1
    depth.set(child.id, level)
    const row = (younger[-level - 1] ??= [])
    row.push(child)
  }
}

function includePartners(
  root: Person,
  descendants: Set<string>,
  index: Map<string, Person>,
  children: Map<string, Person[]>,
  depth: Map<string, number>,
  rows: Person[][],
  below: number,
) {
  // Add partners last so their other relatives do not expand the tree.
  const partners = new Map<string, Person[]>()
  for (const id of [root.id, ...descendants]) {
    const coParents = (children.get(id) ?? []).flatMap((child) => child.parents)
    const level = depth.get(id)!
    const added: Person[] = []
    for (const other of [...index.get(id)!.partners, ...coParents]) {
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

export function ancestry(
  people: Person[],
  root: Person,
  wide: boolean,
  limit = 0,
  cousinDepth = 0,
) {
  const index = new Map(people.map((p) => [p.id, p]))
  const children = indexChildren(people)
  const { depth, available, visited, cycle } = ancestorDepths(root, index, limit)
  const highest = Math.max(...depth.values())
  const rows: Person[][] = Array.from({ length: highest + 1 }, () => [])
  for (const [id, d] of depth) rows[d].push(index.get(id)!)

  const younger: Person[][] = []
  const order = wide ? descendantOrder(root, children, depth) : []
  const descendants = new Set(order.map((p) => p.id))
  // The lateral limit controls how far up to start each branch.
  if (wide) {
    const from = cousinDepth ? Math.min(highest, cousinDepth) : highest
    for (let d = from; d > 0; d--) {
      for (const p of rows[d]) {
        for (const child of children.get(p.id) ?? []) {
          if (depth.has(child.id) || descendants.has(child.id)) continue
          depth.set(child.id, d - 1)
          rows[d - 1].push(child)
        }
      }
    }
    // Continue the lateral branches independently of the direct line.
    let row = rows[0].filter((p) => p.id !== root.id)
    for (let i = 0; row.length; i++) {
      const next: Person[] = []
      for (const parent of row) {
        for (const child of children.get(parent.id) ?? []) {
          if (depth.has(child.id) || descendants.has(child.id)) continue
          depth.set(child.id, -i - 1)
          next.push(child)
        }
      }
      if (next.length) (younger[i] ??= []).push(...next)
      row = next
    }
  }
  placeDescendants(order, depth, younger)
  const below = younger.length
  const chartRows = [...younger.reverse(), ...rows]
  const partners = wide
    ? includePartners(root, descendants, index, children, depth, chartRows, below)
    : new Map<string, Person[]>()
  return {
    ...positionRows({
      rows: chartRows,
      partners,
      root,
      direct: visited,
      depth,
      below,
      descendants,
    }),
    highest,
    available,
    below,
    cycle,
  }
}
