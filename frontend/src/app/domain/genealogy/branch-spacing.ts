import type { Block } from './family-order'

type Anchor = { block: Block; x: number }
type Span = { source: Anchor; left: Anchor; right: Anchor }
type Gap = { to: Block; minimum: number }

// Build constraints on whole couples, never on a single partner.
function familySpans(row: Block[], above: Map<string, Anchor>, position: Map<string, number>) {
  const spans = new Map<string, Span>()
  for (const block of row)
    for (const person of block.members) {
      const parents = person.parents.map((id) => above.get(id)).filter((p): p is Anchor => !!p)
      if (!parents.length || parents.some((p) => p.block !== parents[0].block)) continue
      const source = {
        block: parents[0].block,
        x: (Math.min(...parents.map((p) => p.x)) + Math.max(...parents.map((p) => p.x))) / 2,
      }
      const child = { block, x: position.get(person.id)! }
      const key = JSON.stringify([...person.parents].sort())
      const span = spans.get(key)
      if (!span) spans.set(key, { source, left: child, right: child })
      else span.right = child
    }
  return [...spans.values()].sort((a, b) => a.source.x - b.source.x)
}

function constraints(blocks: Block[][], position: Map<string, number>) {
  const gaps = new Map<Block, Gap[]>()
  function separate(a: Anchor, b: Anchor) {
    if (a.block === b.block) return
    gaps.get(a.block)!.push({ to: b.block, minimum: a.x + 12 - b.x })
  }
  let above = new Map<string, Anchor>()
  for (const line of [...blocks].reverse()) {
    const row = line.filter((b) => b.members.length)
    // Keep the existing card order and prevent a shifted family from
    // covering its neighbour. Extra space can be absorbed by empty gaps.
    for (const [i, b] of row.entries()) {
      gaps.set(b, [])
      if (i) {
        const prev = row[i - 1]
        const end = (p: Block) =>
          (position.get(p.members[0].id)! + position.get(p.members.at(-1)!.id)!) / 2
        separate(
          { block: prev, x: end(prev) + prev.width / 2 },
          { block: b, x: end(b) - b.width / 2 },
        )
      }
    }
    const spans = familySpans(row, above, position)
    for (let i = 1; i < spans.length; i++) {
      const a = spans[i - 1],
        b = spans[i]
      if (a.right.x >= b.left.x || a.source.x === b.source.x) continue
      separate(a.source, b.left)
      separate(a.right, b.source)
    }
    above = new Map(
      row.flatMap((block) =>
        block.members.map((p) => [p.id, { block, x: position.get(p.id)! }] as const),
      ),
    )
  }
  return gaps
}

export function separateBranches(blocks: Block[][], position: Map<string, number>) {
  const gaps = constraints(blocks, position)
  const shift = new Map([...gaps.keys()].map((b) => [b, 0]))
  const queue = [...gaps.keys()]
  const pending = new Set(queue)
  for (let i = 0; i < queue.length; i++) {
    // Conflicting constraints in interrelated families must not cause
    // unbounded growth. Keep the original layout if they cannot settle.
    if (i > gaps.size * 16) return
    const block = queue[i]
    pending.delete(block)
    for (const { to, minimum } of gaps.get(block)!) {
      const value = shift.get(block)! + minimum
      if (value <= shift.get(to)! + 0.001) continue
      shift.set(to, value)
      if (!pending.has(to)) queue.push(to)
      pending.add(to)
    }
  }
  for (const [block, delta] of shift)
    for (const person of block.members) position.set(person.id, position.get(person.id)! + delta)
}
