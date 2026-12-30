import test from 'node:test'
import assert from 'node:assert/strict'
import { familyLinks, lineagePath } from '../frontend/src/app/domain/genealogy/links.ts'
import { timelineLinks } from '../frontend/src/app/domain/genealogy/timeline.ts'
import { spaceColumns } from '../frontend/src/app/domain/genealogy/square-spacing.ts'
import { height, radius } from '../frontend/src/app/domain/genealogy/geometry.ts'

function card(id, x, y, parents = []) {
  return { key: id, x, y, side: false, parentKeys: parents, person: { id, parents, partners: [] } }
}

const parents = ['a', 'b']
const nodes = [
  card('a', 300, 100),
  card('b', 500, 100),
  card('c', 150, 340, parents),
  card('d', 400, 340, parents),
  card('e', 650, 340, parents),
]

function checkFamily(link, cards) {
  const { split, x, arms, trunk, stem } = link
  assert.equal(arms.length, 3)
  assert.ok(split > link.jointY)
  assert.ok(stem.endsWith(`M${x} ${link.jointY} V${split}`))
  assert.equal(trunk.slice(stem.length), ` M150 ${split} H650`)
  for (const arm of arms) {
    const child = cards.find((n) => n.key === arm.id)
    assert.equal(arm.d, `M${child.x} ${split} V${child.y - height(child)}`)
    assert.ok(split < child.y - height(child))
  }
  const path = lineagePath(link, new Set(['c']))
  assert.ok(path.includes(`M150 ${split} H${x}`))
  assert.ok(!path.includes('650'))
}

test('une seule barre en angles droits, même avec des cartes de tailles différentes', () => {
  const cards = nodes.map((n) => ({ ...n, side: n.key === 'e' }))
  checkFamily(familyLinks(cards, cards[0].person, 'square')[0], cards)
})

test('frise : une barre et trois descentes verticales pour trois années de naissance', () => {
  const chart = nodes.map((n, i) => ({ ...n, y: [100, 136, 380, 404, 464][i] }))
  const families = familyLinks(nodes, nodes[0].person)
  checkFamily(timelineLinks(chart, families, 'square')[0], chart)
})

test('une descente longue garde sa colonne libre en élargissant le dessin', () => {
  const cards = [card('a', 150, 100), card('c', 150, 340, ['a']), card('d', 150, 580, ['a'])]
  const layout = { nodes: cards, center: 150, width: 260 }
  const links = familyLinks(cards, cards[0].person, 'square')
  const spaced = spaceColumns(layout, links, 'd')
  const [, middle, child] = spaced.nodes
  assert.ok(child.x - middle.x > radius(middle))
  assert.ok(spaced.width > layout.width)
  assert.equal(spaced.center, child.x)
  assert.equal(cards[2].x, 150)
  const [link] = familyLinks(spaced.nodes, cards[0].person, 'square')
  assert.equal(link.arms[1].d, `M${child.x} ${link.split} V506`)
})

test('quand les dates coïncident la barre reste au-dessus de tous les enfants', () => {
  const base = [card('a', 100, 100), card('b', 320, 350, ['a']), card('c', 550, 350, ['a'])]
  const cards = base.map((n, i) => ({ ...n, y: i === 2 ? 410 : 130 }))
  const [link] = timelineLinks(cards, familyLinks(base, base[0].person), 'square')
  assert.ok(link.split < 130 - height(cards[1]))
  assert.equal(link.jointY, 130 - height(cards[0]))
  assert.ok(link.arms.every((a) => !a.d.includes('H')))
})
