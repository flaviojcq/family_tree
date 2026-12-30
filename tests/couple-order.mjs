import test from 'node:test'
import assert from 'node:assert/strict'
import { ancestry } from '../frontend/src/app/domain/genealogy/ancestry.ts'
import { closeFamily } from '../frontend/src/app/domain/genealogy/close-family.ts'
import { timelineLayout } from '../frontend/src/app/domain/genealogy/timeline.ts'
import { spaceColumns } from '../frontend/src/app/domain/genealogy/square-spacing.ts'
import { radius } from '../frontend/src/app/domain/genealogy/geometry.ts'

function person(id, sex, parents = [], partners = [], birth = '') {
  return { id, sex, parents, partners, birth }
}
function verify(chart, left, right) {
  const a = chart.nodes.find((n) => n.key === left)
  const b = chart.nodes.find((n) => n.key === right)
  assert.ok(a.x + radius(a) < b.x - radius(b))
}
test('une femme au centre reste à droite de ses conjoints dans les vues Proches et Avec cousins', () => {
  const root = person('f', 'F', [], ['a', 'b'], '1980')
  const people = [
    root,
    person('a', 'M', [], ['f'], '1985'),
    person('b', 'M', [], ['f'], '1979'),
    person('c', 'F', ['f', 'b'], [], '2003'),
  ]
  const close = closeFamily(root, [people[3]], (ids) =>
    ids.map((id) => people.find((p) => p.id === id)),
  )
  for (const chart of [close, ancestry(people, root, true)]) {
    for (const view of [chart, timelineLayout(chart.nodes, chart.width, root.id)]) {
      verify(view, 'a', 'f')
      verify(view, 'b', 'f')
      assert.equal(view.center, view.nodes.find((n) => n.key === 'f').x)
    }
  }
  assert.deepEqual(root.partners, ['a', 'b'])
})

test('la sœur aînée reste avant son frère et à droite de son conjoint', () => {
  const root = person('p', 'M')
  const people = [
    root,
    person('f', 'F', ['p'], ['m'], '1972'),
    person('m', 'M', [], ['f'], '1982'),
    person('b', 'M', ['p'], [], '1975'),
  ]
  const chart = ancestry(people, root, true)
  verify(chart, 'm', 'f')
  verify(chart, 'f', 'b')
})

test('deux coparents sans mariage explicite sont ordonnés même sur la frise', () => {
  const f = person('f', 'F', [], [], '1960'),
    m = person('m', 'M', [], [], '1978'),
    c = person('c', 'M', ['f', 'm'], [], '2000')
  const nodes = [f, m, c].map((p, i) => ({
    key: p.id,
    person: p,
    parentKeys: p.parents,
    x: 120 + i * 210,
    y: 100,
    side: false,
  }))
  const chart = timelineLayout(nodes, 800, 'f')
  verify(chart, 'm', 'f')
  assert.equal(chart.nodes[1].y - chart.nodes[0].y, 18 * 12)
  assert.equal(nodes[0].x, 120)
})

test('un décalage de colonne en angles droits entraîne la conjointe', () => {
  const nodes = [person('x', 'F'), person('m', 'M', [], ['f']), person('f', 'F')].map((p, i) => ({
    key: p.id,
    person: p,
    parentKeys: [],
    x: [120, 120, 320][i],
    y: [100, 310, 550][i],
    side: false,
  }))
  const chart = spaceColumns(
    { nodes, center: 320, width: 500 },
    [{ parents: ['x'], arms: [{ id: 'm' }], split: 145 }],
    'f',
  )
  verify(chart, 'm', 'f')
  assert.equal(chart.center, chart.nodes[2].x)
})
