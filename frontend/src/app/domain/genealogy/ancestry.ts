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
function includeYounger(
  rows: Person[][],
  depth: Map<string, number>,
  children: Map<string, Person[]>,
  root: Person,
  descendants: Set<string>,
  younger: Person[][],
) {
  // Continue below the focus, including nieces, nephews and cousins' children.
  // Discover each person once, even when both parents are displayed.
  let row = rows[0]
  while (row.length) {
    const next: Person[] = []
    for (const parent of row) {
      for (const child of children.get(parent.id) ?? []) {
        if (depth.has(child.id)) continue
        depth.set(child.id, -younger.length - 1)
        next.push(child)
      }
    }
    for (const child of next) {
      if (child.parents.some((id) => id === root.id || descendants.has(id)))
        descendants.add(child.id)
    }
    if (next.length) younger.push(next)
    row = next
  }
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
  const descendants = new Set<string>()
  // The lateral limit controls how far up to start each branch.
  if (wide) {
    const from = cousinDepth ? Math.min(highest, cousinDepth) : highest
    for (let d = from; d > 0; d--) {
      for (const p of rows[d]) {
        for (const child of children.get(p.id) ?? []) {
          if (depth.has(child.id)) continue
          depth.set(child.id, d - 1)
          rows[d - 1].push(child)
        }
      }
    }
    includeYounger(rows, depth, children, root, descendants, younger)
  }
  const below = younger.length
  return {
    ...positionRows({
      rows: [...younger.reverse(), ...rows],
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
