import { countConflicts } from './placement-quality.ts'
import { separateBranches } from './branch-spacing.ts'
import { orderSiblings, sortAdjacentSiblings } from './birth-order.ts'
import { cardScale, parentOrder, sideWidth, pairGap, cardWidth } from './geometry.ts'
import { orderFamilies, type Block } from './family-order.ts'
import { reserveBranches, branchGap, siblingGap } from './pedigree.ts'
import { rowFitter, alignAnchors, type Constraint } from './row-spacing.ts'
import type { Person } from '../person'

interface LayoutInput {
  rows: Person[][]
  root: Person
  direct: Set<string>
  depth: Map<string, number>
  below: number
  partners: Map<string, Person[]>
  descendants: Set<string>
}
function prepareBlocks({ rows, root, direct, depth, below, descendants, partners }: LayoutInput) {
  const people = new Map(rows.flat().map((p) => [p.id, p]))
  const blocks: Block[][] = rows.map(() => [])
  const assigned = new Set<string>()

  const highest = rows.length - 1
  const scale = (row: number) => cardScale(row - below)
  const partnerIds = new Set(
    [root.id, ...descendants].flatMap((id) => (partners.get(id) ?? []).map((p) => p.id)),
  )
  const full = (p: Person) => direct.has(p.id) || descendants.has(p.id) || partnerIds.has(p.id)
  const pitch = (person: Person) => (full(person) ? pairGap : sideWidth + (pairGap - cardWidth))
  function plant(members: Person[], level: number): Block {
    const block = {
      members,
      level,
      x: 0,
      width:
        ((full(members[0]) ? cardWidth : sideWidth) + (members.length - 1) * pitch(members[0])) *
        scale(level),
    }
    blocks[level].push(block)
    for (const p of members) assigned.add(p.id)
    return block
  }
  const base = plant([root], below)
  const above = new Map<string, Block>()
  // Allocate adjacent generations first. A shared ancestor gets only one card.
  for (let d = below; d <= highest; d++) {
    for (const p of rows[d]) {
      if (d > 0 && direct.has(p.id) && !assigned.has(p.id)) plant([p], d)
    }
    for (const block of blocks[d]) {
      for (const person of block.members) {
        const parents = person.parents
          .filter((id) => depth.get(id) === d - below + 1 && !assigned.has(id) && direct.has(id))
          .map((id) => people.get(id)!)
          .sort(parentOrder)
        if (parents.length) above.set(person.id, plant(parents, d + 1))
      }
    }
  }

  reserveBranches(rows, base, above, scale)
  // Keep the focus ancestry anchored before widening its block.
  const companions = partners.get(root.id) ?? []
  base.members.push(...companions)
  base.width += companions.length * pairGap
  for (const p of companions) assigned.add(p.id)
  return { blocks, assigned, plant, base, above, scale, full, pitch }
}
type Pedigree = ReturnType<typeof prepareBlocks>
function createRowOrder(
  { root, direct, rows, partners }: LayoutInput,
  { blocks, above, assigned, plant }: Pedigree,
  position: Map<string, number>,
  parentCenter: (p: Person) => number,
) {
  // A branch belongs to the displayed parent, regardless of surnames.
  // Shared children and their descendants can occupy the middle.
  const sides = new Map<string, number>()
  const parents = above.get(root.id)
  const split = parents?.members.length === 2
  if (split) {
    for (const line of blocks)
      for (const block of line) {
        for (const [i, p] of block.members.entries()) {
          sides.set(p.id, block === parents ? (i === 0 ? -1 : 1) : Math.sign(block.x))
        }
      }
  }
  const fixed = (b: Block) => !b.members.length || direct.has(b.members[0].id)
  function branch(block: Block) {
    return fixed(block) ? Math.sign(block.x) : (sides.get(block.members[0].id) ?? 0)
  }

  function orderRow(d: number) {
    const line = blocks[d]
    for (const person of rows[d]) {
      if (assigned.has(person.id)) continue
      plant([person, ...(partners.get(person.id) ?? [])], d).x = parentCenter(person)
      if (split) {
        const inherited = person.parents.filter((id) => sides.has(id)).map((id) => sides.get(id)!)
        sides.set(
          person.id,
          inherited.length && inherited.every((side) => side === inherited[0]) ? inherited[0] : 0,
        )
      }
    }
    if (line.some((b) => !direct.has(b.members[0].id)))
      orderFamilies(line, position, direct, blocks[d - 1] ?? [])
    else line.sort((a, b) => a.x - b.x)
    if (split && line.some((b) => !fixed(b))) {
      // Keep the crossing-minimising order within each half. A zero-width
      // divider reserves the centre on rows without the focus or its parents.
      if (!line.some((b) => fixed(b) && b.x === 0) && line.some((b) => branch(b) !== 0))
        line.push({ members: [], x: 0, width: 0, level: d })
      line.sort((a, b) => branch(a) - branch(b))
    }
  }

  return { fixed, orderRow }
}
function createMeasurements(blocks: Block[][], fixed: (block: Block) => boolean) {
  const highest = blocks.length - 1
  const distances: number[][] = []
  const constraints = new Map<Block, Constraint>()

  function measureRow(d: number) {
    const line = blocks[d]
    let last = -1
    const minimum: number[] = []
    const gap = branchGap(highest - d)
    for (const [i, block] of line.entries()) {
      const prev = line[i - 1]
      let spacing = gap
      if (prev && (!prev.members.length || !block.members.length)) spacing = 12
      else if (prev && (!fixed(prev) || !fixed(block))) {
        const siblings = prev.members[0].parents.some((id) => block.members[0].parents.includes(id))
        spacing = siblings ? siblingGap : 24
      }
      minimum[i] = prev ? minimum[i - 1] + (prev.width + block.width) / 2 + spacing : 0
      if (fixed(block)) {
        if (last >= 0)
          constraints.set(block, { prev: line[last], distance: minimum[i] - minimum[last] })
        last = i
      }
    }
    distances[d] = minimum
  }

  return { distances, constraints, measureRow }
}
function renderChart(
  { rows, root, below }: LayoutInput,
  position: Map<string, number>,
  full: (person: Person) => boolean,
  scale: (row: number) => number,
) {
  const highest = rows.length - 1
  const margin = 120
  const left = Math.min(...position.values()) - margin
  const width = Math.max(...position.values()) - left + margin
  const y: number[] = []
  y[highest] = 100
  for (let d = highest - 1; d >= 0; d--)
    y[d] = y[d + 1] + 74 * (scale(d) + scale(d + 1)) + 74 + Math.min(44, (highest - d - 1) * 8)
  const nodes = rows.flatMap((row, d) =>
    row.map((person) => ({
      person,
      x: position.get(person.id)! - left,
      y: y[d],
      level: d - below,
      side: !full(person),
    })),
  )
  return {
    nodes,
    width,
    height: y[0] + 100,
    center: position.get(root.id)! - left,
    focusY: y[below],
  }
}

function coordinates({ base, scale, pitch }: Pedigree) {
  const position = new Map<string, number>()
  function record(block: Block) {
    // Keep the relative first for anchoring and sibling order. Only the
    // displayed slots within this union follow the order of the parents.
    const slots = [...block.members].sort(parentOrder)
    slots.forEach((p, j) =>
      position.set(
        p.id,
        block.x + (j - (block.members.length - 1) / 2) * pitch(p) * scale(block.level),
      ),
    )
  }
  function parentCenter(person: Person) {
    const xs = person.parents.filter((id) => position.has(id)).map((id) => position.get(id)!)
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : base.x
  }

  return { position, parentCenter, record }
}
function candidate(input: LayoutInput, strategy: 'birth' | 'spread' | 'anchored') {
  const pedigree = prepareBlocks(input)
  const { blocks, scale, full } = pedigree
  const highest = blocks.length - 1
  const { position, record, parentCenter } = coordinates(pedigree)
  const { fixed, orderRow } = createRowOrder(input, pedigree, position, parentCenter)
  const { measureRow, distances, constraints } = createMeasurements(blocks, fixed)
  const fitRow = rowFitter(blocks, distances, fixed, parentCenter, record)
  for (let d = highest; d >= 0; d--) {
    orderRow(d)
    if (strategy === 'anchored') sortAdjacentSiblings(blocks[d], fixed)
    else orderSiblings(blocks[d], fixed, position, strategy === 'spread')
    measureRow(d)
    // Give siblings distinct anchors before ordering their own children.
    fitRow(d, false)
  }
  alignAnchors(blocks, fixed, constraints)
  for (let d = highest; d >= 0; d--) fitRow(d, true)

  for (const row of blocks) for (const block of row) block.members.sort(parentOrder)
  separateBranches(blocks, position)
  return renderChart(input, position, full, scale)
}

export function positionRows(input: LayoutInput) {
  let best = candidate(input, 'birth')
  let conflicts = countConflicts(best.nodes)
  for (const strategy of ['spread', 'anchored'] as const) {
    if (!conflicts) break
    const alternative = candidate(input, strategy)
    const score = countConflicts(alternative.nodes)
    if (score >= conflicts) continue
    conflicts = score
    best = alternative
  }
  return best
}
