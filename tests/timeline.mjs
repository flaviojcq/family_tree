import test from 'node:test'
import assert from 'node:assert/strict'
import {
  timelineLayout,
  yearSpacing,
  birthYear,
} from '../frontend/src/app/domain/genealogy/timeline.ts'

test('la frise respecte les écarts en années et distingue les fiches sans date', () => {
  const cards = ['2003', '15 MAR 2005', '2010', 'ABT 2003', ''].map((birth, i) => ({
    key: String(i),
    person: { birth },
    parentKeys: [],
    x: [120, 320, 520, 120, 720][i],
    y: i === 3 ? 100 : 350,
    side: false,
  }))
  const { nodes, axis, width } = timelineLayout(cards, 1100, '0', 2026)
  assert.equal(axis.today, 2026)
  assert.equal(width, 1100)
  assert.equal(nodes[1].y - nodes[0].y, 2 * yearSpacing)
  assert.equal(nodes[2].y - nodes[0].y, 7 * yearSpacing)
  assert.equal(nodes[3].y, nodes[0].y)
  assert.ok(Math.abs(nodes[3].x - nodes[0].x) > 184)
  assert.equal(nodes[0].x, cards[0].x)
  assert.equal(birthYear(nodes[4]), null)
  assert.ok(Number.isFinite(nodes[4].y))
  assert.equal(cards[4].person.birth, '')
})

function positions(people, visible = people) {
  const cards = visible.map((person, i) => ({
    person,
    key: person.id,
    parentKeys: person.parents,
    x: 120 + i * 210,
    y: 100,
    side: false,
  }))
  const { nodes, axis } = timelineLayout(cards, 1800, cards[0].key, 2026, people)
  return nodes.map((n) => axis.first + (n.y - 100) / yearSpacing)
}

test('un parent sans date précède son aîné de 25 ans, même si celui-ci est filtré', () => {
  const people = [
    { id: 'p', birth: '', parents: ['g'] },
    { id: 'g', birth: '', parents: [] },
    { id: 'b', birth: '2001', parents: ['p'] },
    { id: 'a', birth: '1995', parents: ['p'] },
  ]
  assert.deepEqual(positions(people), [1970, 1945, 2001, 1995])
  assert.deepEqual(positions(people, people.slice(0, 3)), [1970, 1945, 2001])
  assert.equal(people[0].birth, '')
})

test('un enfant sans date suit le plus jeune parent de 25 ans, sans dépasser cette année', () => {
  const people = [
    { id: 'a', birth: '1965', parents: [] },
    { id: 'b', birth: '1970', parents: [] },
    { id: 'c', birth: '', parents: ['a', 'b'] },
    { id: 'd', birth: '', parents: ['c'] },
    { id: 'e', birth: '', parents: ['d'] },
  ]
  assert.deepEqual(positions(people), [1965, 1970, 1995, 2020, 2026])
})

test('la date des enfants est prioritaire et une boucle sans date reste finie', () => {
  const people = [
    { id: 'g', birth: '1940', parents: [] },
    { id: 'p', birth: '', parents: ['g'] },
    { id: 'a', birth: '1995', parents: ['p'] },
    { id: 'x', birth: '', parents: ['y'] },
    { id: 'y', birth: '', parents: ['x'] },
  ]
  assert.deepEqual(positions(people).slice(0, 3), [1940, 1970, 1995])
  assert.ok(positions(people).every(Number.isFinite))
})

test('la frise aligne les conjoints avant le calcul des 25 ans et respecte une date retrouvée', () => {
  const spouse = { id: 'a', birth: '', parents: [], partners: ['b'] }
  const partner = { id: 'b', birth: '14 MAR 1842', parents: [], partners: ['a'] }
  const child = { id: 'c', birth: '1879', parents: ['a', 'b'] }
  const family = [spouse, partner, child]
  assert.deepEqual(positions(family), [1842, 1842, 1879])
  assert.equal(spouse.birth, '')
  assert.deepEqual(positions(family, [spouse, child]), [1842, 1879])
  spouse.birth = '1847'
  assert.deepEqual(positions(family), [1847, 1842, 1879])
})

test('une union sans enfant utilise en priorité le conjoint visible dont la naissance est connue', () => {
  const people = [
    { id: 'a', birth: '', parents: [], partners: ['b', 'c'] },
    { id: 'b', birth: '1842', parents: [] },
    { id: 'c', birth: '1850', parents: [] },
  ]
  assert.deepEqual(positions(people), [1842, 1842, 1850])
  assert.deepEqual(positions(people, [people[0], people[2]]), [1850, 1850])
})
