import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../frontend/src/app/domain/import.ts'
import { normalize } from '../frontend/src/app/domain/person.ts'
import { readFileSync } from 'node:fs'

test('700 personnes et relations GEDCOM, aller-retour JSON', () => {
  const people = Array.from(
    { length: 700 },
    (_, i) => '0 @I' + i + '@ INDI\n1 NAME Éloïse /Dupré/',
  ).join('\r\n')
  const rows = parse(
    people +
      '\n1 BIRT\n2 DATE ABT 1901\n2 PLAC Dijon\n0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 CHIL @I699@\n0 TRLR',
  )
  assert.equal(rows.length, 700)
  assert.deepEqual(rows[1].partners, ['@I2@'])
  assert.deepEqual(rows[699].parents, ['@I1@', '@I2@'])
  assert.equal(rows[699].birth, 'ABT 1901')
  assert.equal(rows[699].place, 'Dijon')
  assert.equal(normalize(rows[699].name), 'eloise dupre')
  assert.deepEqual(parse(JSON.stringify(rows)), rows)
})
test('famille fictive valide', () =>
  assert.equal(parse(readFileSync('tests/fixtures/family.json', 'utf8')).length, 12))
test('refus des fichiers invalides et liens cassés', () => {
  for (const raw of ['', '[]', '[{}]', '0 @I1@ INDI\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@'])
    assert.throws(() => parse(raw))
})
import { ancestry } from '../frontend/src/app/domain/genealogy/ancestry.ts'
import { cardScale } from '../frontend/src/app/domain/genealogy/geometry.ts'
import { familyLinks } from '../frontend/src/app/domain/genealogy/links.ts'
function edgeCount(chart, root) {
  return familyLinks(chart.nodes, root).reduce((n, g) => n + g.parents.length * g.arms.length, 0)
}
const person = (id, ...parents) => ({
  id: String(id),
  parents: parents.map(String),
  partners: [],
  name: String(id),
  birth: '',
  place: '',
  death: '',
})
test('fratrie, oncle, cousin, autre parent et enfant du cousin', () => {
  const data = [
    person(1, 2, 3),
    person(2, 4, 5),
    person(3),
    person(4),
    person(5),
    person(6, 4, 5),
    person(7, 6, 9),
    person(8, 2, 3),
    person(9),
    person(10, 7),
  ]
  const ids = (wide) =>
    ancestry(data, data[0], wide)
      .nodes.map((n) => Number(n.person.id))
      .sort((a, b) => a - b)
  assert.deepEqual(ids(false), [1, 2, 3, 4, 5])
  assert.deepEqual(ids(true), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})
test('ancêtre commun sur deux générations, sans doublons', () => {
  const data = [person(1, 2, 3), person(2, 4), person(3, 5), person(4), person(5, 4)]
  const chart = ancestry(data, data[0], false)
  assert.equal(chart.nodes.length, 5)
  assert.equal(chart.highest, 3)
  assert.equal(edgeCount(chart, data[0]), 5)
  assert.equal(chart.cycle, false)
})
test('boucle de filiation et personne isolée', () => {
  const data = [person(1, 2), person(2, 1), person(3)]
  assert.equal(ancestry(data, data[0], true).cycle, true)
  assert.equal(ancestry(data, data[2], false).nodes.length, 1)
})
test('714 personnes, toutes les générations et aucune superposition', () => {
  const data = Array.from({ length: 714 }, (_, i) =>
    person(i, ...[2 * i + 1, 2 * i + 2].filter((v) => v < 714)),
  )
  const start = performance.now()
  const chart = ancestry(data, data[0], true)
  console.log('Calcul du placement de 714 personnes en ms', performance.now() - start)
  assert.equal(chart.nodes.length, 714)
  assert.equal(edgeCount(chart, data[0]), 713)
  assert.equal(chart.highest, 9)
  for (const n of chart.nodes) {
    assert.ok(n.x >= 92 && n.x <= chart.width - 92)
    assert.ok(n.y >= 54 && n.y <= chart.height - 54)
    for (const m of chart.nodes)
      if (n !== m && n.y === m.y) assert.ok(Math.abs(n.x - m.x) >= 184 * cardScale(n.level))
  }
})
test('limiter les générations et les branches cousines', () => {
  const data = [
    person(1, 2, 3),
    person(2, 4, 5),
    person(3),
    person(4, 9),
    person(5),
    person(6, 4, 5),
    person(7, 6),
    person(8, 2, 3),
    person(9),
  ]
  for (const [wide, limit, size] of [
    [false, 1, 3],
    [true, 1, 4],
    [false, 2, 5],
    [true, 2, 8],
    [true, 0, 9],
    [true, 6, 9],
  ]) {
    const chart = ancestry(data, data[0], wide, limit)
    assert.equal(chart.nodes.length, size)
    assert.equal(chart.available, 3)
    assert.equal(chart.highest, Math.min(limit || 3, 3))
  }
  assert.equal(ancestry(data, data[8], false, 2).highest, 0)
})
test('un parent commun reste visible par le chemin court', () => {
  const data = [person(1, 2, 3), person(2, 3), person(3)]
  assert.equal(ancestry(data, data[0], false, 1).nodes.length, 3)
})
test('jonction centrale, fratrie et demi-frère', () => {
  const data = [person(1, 3, 2), person(2), person(3), person(4, 2, 3), person(5, 2)]
  data[1].sex = 'M'
  data[2].sex = 'F'
  const { nodes } = ancestry(data, data[0], true)
  const family = familyLinks(nodes, data[0])
  assert.equal(family.length, 2)
  const couple = family.find((g) => g.parents.length === 2)
  assert.deepEqual(couple.parents, ['2', '3'])
  const parents = nodes.filter((n) => couple.parents.includes(n.person.id))
  assert.equal(couple.x, (parents[0].x + parents[1].x) / 2)
  assert.equal(couple.jointY, parents[0].y)
  assert.deepEqual(couple.arms.map((a) => a.id).sort(), ['1', '4'])
  for (const arm of couple.arms) {
    const child = nodes.find((n) => n.person.id === arm.id)
    assert.ok(arm.d.startsWith(`M${couple.x} ${couple.split} `))
    if (child.x !== couple.x) assert.ok(arm.d.includes(` C${couple.x} `))
  }
  assert.deepEqual(
    family.find((g) => g.parents.length === 1).arms.map((a) => a.id),
    ['5'],
  )
})
test('ordre des parents dans un GEDCOM avec WIFE avant HUSB', () => {
  const data = parse(
    '0 @A@ INDI\n1 SEX F\n0 @B@ INDI\n1 SEX M\n0 @C@ INDI\n0 @F@ FAM\n1 WIFE @A@\n1 HUSB @B@\n1 CHIL @C@',
  )
  assert.deepEqual(data[2].parents, ['@B@', '@A@'])
  assert.equal(data[0].sex, 'F')
})
import { nameParts } from '../frontend/src/app/domain/person.ts'
test('prénoms et noms composés des anciens fichiers', () => {
  assert.deepEqual(nameParts({ name: 'Jean Paul DU PONT' }), {
    given: 'Jean Paul',
    surname: 'DU PONT',
  })
  assert.deepEqual(nameParts({ name: 'Marie Anne de la Tour' }), {
    given: 'Marie Anne',
    surname: 'de la Tour',
  })
  assert.deepEqual(nameParts({ name: 'Léa' }), { given: 'Léa', surname: '' })
})
test('conservation du nom GEDCOM après export JSON', () => {
  const rows = parse(
    '0 @I1@ INDI\n1 NAME Anna Marie /Martin Dupont/\n0 @I2@ INDI\n1 NAME /Le Gall/',
  )
  const data = parse(JSON.stringify(rows))
  assert.deepEqual(nameParts(data[0]), { given: 'Anna Marie', surname: 'Martin Dupont' })
  assert.deepEqual(nameParts(data[1]), { given: '', surname: 'Le Gall' })
})

test('les couples restent proches et les branches s’écartent vers le bas', () => {
  const data = Array.from({ length: 127 }, (_, i) =>
    person(i, ...[2 * i + 1, 2 * i + 2].filter((v) => v < 127)),
  )
  const { nodes } = ancestry(data, data[0], false)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  const spread = []
  for (let generation = 2; generation <= 6; generation++) {
    const start = 2 ** generation - 1
    const x = (i) => byId.get(String(start + i)).x
    assert.ok(Math.abs(x(1) - x(0) - 202 * cardScale(generation)) < 1e-8)
    spread.push(x(2) - x(1))
  }
  for (let i = 1; i < spread.length; i++) assert.ok(spread[i] < spread[i - 1])
  for (const group of familyLinks(nodes, data[0])) {
    assert.ok(group.split > group.jointY + 74 * cardScale(byId.get(group.parents[0]).level))
    assert.ok(
      group.split < byId.get(group.arms[0].id).y - 74 * cardScale(byId.get(group.arms[0].id).level),
    )
  }
})
test('un lien long contourne la carte de la génération intermédiaire', () => {
  const nodes = [
    { person: person(1), x: 320, y: 100 },
    { person: person(2), x: 320, y: 330 },
    { person: person(3, 1), x: 320, y: 560 },
  ]
  const [link] = familyLinks(nodes, nodes[2].person)
  const route = link.arms[0].d
  const match = route.match(/ C[\d.]+ [\d.]+ [\d.]+ [\d.]+ ([\d.]+) ([\d.]+) V([\d.]+)/)
  assert.ok(match)
  assert.ok(Math.abs(+match[1] - 320) > 92)
  assert.ok(+match[2] < 330 - 74 && +match[3] > 330 + 74)
})
test('une seule branche connue reste du côté du parent concerné', () => {
  const data = [person(1, 2, 3), person(2, 4, 5), person(3), person(4), person(5)]
  const { nodes } = ancestry(data, data[0], false)
  const x = (id) => nodes.find((n) => n.person.id === String(id)).x
  assert.ok(x(5) + 92 * cardScale(2) < (x(2) + x(3)) / 2)
  assert.ok(x(2) < x(3))
})

test('les branches latérales peuvent être limitées sans tronquer les ascendants', () => {
  const data = [
    person(1, 2, 3),
    person(2, 4, 5),
    person(3),
    person(4, 6, 7),
    person(5),
    person(6),
    person(7),
    person(8, 4, 5),
    person(9, 8),
    person(10, 6, 7),
    person(11, 10),
    person(12, 11),
  ]
  const closest = ancestry(data, data[0], true, 0, 2)
  const all = ancestry(data, data[0], true)
  assert.equal(closest.highest, 3)
  assert.deepEqual(
    closest.nodes
      .filter((n) => n.side)
      .map((n) => n.person.id)
      .sort(),
    ['8', '9'],
  )
  assert.equal(all.nodes.length, 12)
  assert.deepEqual(
    closest.nodes.filter((n) => !n.side).map((n) => n.person.id),
    all.nodes.filter((n) => !n.side).map((n) => n.person.id),
  )
})
test('fratries de part et d’autre du couple, sans inversion des liens', () => {
  const data = [
    person(1, 2, 3),
    person(2, 4, 5),
    person(3, 6, 7),
    person(4),
    person(5),
    person(6),
    person(7),
    person(8, 4, 5),
    person(9, 4, 5),
    person(10, 6, 7),
    person(11, 6, 7),
    person(12, 8),
    person(13, 11),
  ]
  const { nodes } = ancestry(data, data[0], true)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  const links = familyLinks(nodes, data[0])
  const arms = links.flatMap((g) => g.arms.map((a) => ({ from: g.x, to: byId.get(a.id) })))
  for (const a of arms)
    for (const b of arms) {
      if (a.to.y === b.to.y && a.from < b.from) assert.ok(a.to.x < b.to.x)
    }
  const family = links.find((g) => g.parents.includes('4'))
  assert.equal(family.arms.length, 3)
  for (const arm of family.arms) {
    const child = byId.get(arm.id)
    assert.ok(arm.d.endsWith(' V' + (child.y - (child.side ? 50 : 74) * cardScale(child.level))))
  }
  assert.ok(byId.get('8').x < byId.get('2').x)
  assert.ok(byId.get('11').x > byId.get('3').x)
})
test('une union sans enfant visible contourne les personnes intermédiaires', () => {
  const a = { ...person(1), partners: ['3'] }
  const nodes = [a, person(2), person(3)].map((p, i) => ({
    person: p,
    x: 120 + 212 * i,
    y: 100,
    side: i > 0,
  }))
  const [link] = familyLinks(nodes, a)
  assert.ok(link.jointY > 174)
})
test('une seule jonction pour des enfants situés à des niveaux différents', () => {
  const nodes = [
    { person: person(1), x: 120, y: 100 },
    { person: person(2), x: 332, y: 100 },
    { person: person(3, 1, 2), x: 226, y: 340 },
    { person: person(4, 1, 2), x: 490, y: 580 },
  ]
  const links = familyLinks(nodes, nodes[3].person)
  assert.equal(links.length, 1)
  assert.equal(links[0].arms.length, 2)
  assert.ok(links[0].arms[1].d.endsWith(' V506'))
})

test('asymmetric pedigree reserves the empty branch even with cousins', () => {
  const data = [
    person(0, 1, 2),
    person(1, 3, 4),
    person(2, 5, 6),
    person(3),
    person(4),
    person(5, 7, 8),
    person(6, 9, 10),
    person(7),
    person(8),
    person(9),
    person(10),
    ...Array.from({ length: 14 }, (_, i) => person(i + 11, 5, 6)),
  ]
  for (const wide of [false, true]) {
    const { nodes, center } = ancestry(data, data[0], wide)
    const find = (id) => nodes.find((n) => n.person.id === String(id))
    for (const id of [1, 3, 4]) assert.ok(find(id).x + 92 * cardScale(find(id).level) < center)
    for (const id of [2, 5, 6, 7, 8, 9, 10])
      assert.ok(find(id).x - 92 * cardScale(find(id).level) > center)
    for (const link of familyLinks(nodes, data[0])) {
      for (const path of [link.trunk, ...link.arms.map((a) => a.d)])
        assert.match(path, /^[MCHV0-9. -]+$/)
    }
  }
  assert.equal(cardScale(0), 1)
  for (let i = 1; i <= 18; i++) assert.ok(cardScale(i) < cardScale(i - 1) && cardScale(i) >= 0.68)
})

test('les enfants et petits-enfants apparaissent même sans ascendant connu', () => {
  const data = [person(1), person(2, 1), person(3, 1), person(4, 2), person(5, 3)]
  const chart = ancestry(data, data[0], true)
  assert.equal(chart.below, 2)
  assert.equal(chart.highest, 0)
  assert.equal(chart.nodes.length, 5)
  assert.equal(edgeCount(chart, data[0]), 4)
  for (const n of chart.nodes) {
    assert.equal(n.side, false)
    assert.ok(n.y + 74 < chart.height)
    assert.equal(n.y === chart.focusY, n.person.id === '1')
  }
  assert.equal(ancestry(data, data[0], false).nodes.length, 1)
})
test('les enfants de la fratrie suivent leur parent même si les fiches sont mélangées', () => {
  const data = [
    person(1, 2, 3),
    person(2),
    person(3),
    person(4, 2, 3),
    person(5, 2, 3),
    person(6, 5),
    person(7, 4),
    person(8, 1),
    person(9, 8),
  ]
  const chart = ancestry(data, data[0], true, 1)
  const byId = new Map(chart.nodes.map((n) => [n.person.id, n]))
  assert.equal(chart.below, 2)
  assert.equal(byId.get('9').side, false)
  assert.equal(byId.get('6').side, true)
  const sorted = [...chart.nodes].filter((n) => n.level === -1).sort((a, b) => a.x - b.x)
  const xs = sorted.map((n) => byId.get(n.person.parents[0]).x)
  assert.deepEqual(
    xs,
    [...xs].sort((a, b) => a - b),
  )
})
test('les fratries de même génération partagent une hauteur de raccordement', () => {
  const nodes = [
    { person: person(1), x: 100, y: 100 },
    { person: person(2), x: 320, y: 100 },
    { person: person(3, 1), x: 540, y: 340 },
    { person: person(4, 2), x: 760, y: 340 },
  ]
  for (const order of [nodes, [...nodes].reverse()]) {
    const links = familyLinks(order, nodes[0].person)
    assert.equal(links[0].split, links[1].split)
    assert.equal(links[0].color, links[1].color)
  }
})

test("les cousins restent du côté de leur parent quand la branche opposée s'arrête", () => {
  for (const mirror of [false, true]) {
    const data = [
      person(0, ...(mirror ? [2, 1] : [1, 2])),
      person(1, 3, 4),
      person(2, 5, 6),
      person(3),
      person(4),
      person(5, 7, 8),
      person(6, 9, 10),
      person(7),
      person(8),
      person(9),
      person(10),
    ]
    for (let i = 11; i < 43; i += 4) {
      data.push(person(i, 7, 8), person(i + 1, i), person(i + 2, i + 1), person(i + 3, i + 2))
    }
    const { nodes, center } = ancestry(data, data[0], true)
    assert.equal(nodes.length, data.length)
    for (const n of nodes.filter((n) => n.side)) {
      const direction = mirror ? -1 : 1
      assert.ok((n.x - center) * direction > 74 * cardScale(n.level))
    }
  }
})

test('huit générations avec conjoints, autres unions et sans extension aux beaux-parents', () => {
  const people = [person(0)]
  for (let i = 0; i < 8; i++) {
    people.push(person(100 + i, 200), person(i + 1, i, 100 + i))
  }
  people.push(person(200), person(201, 100), person(202), person(203), person(204, 3, 203))
  people[people.findIndex((p) => p.id === '8')].partners = ['202']
  const { nodes, below } = ancestry(people, people[0], true)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  assert.equal(below, 8)
  assert.equal(nodes.length, 20)
  assert.ok(!byId.has('200') && !byId.has('201'))
  const links = familyLinks(nodes, people[0])
  for (let i = 0; i < 8; i++) {
    const parent = byId.get(String(i))
    const partner = byId.get(String(100 + i))
    assert.equal(parent.y, partner.y)
    assert.equal(Math.abs(parent.x - partner.x), 202)
    const link = links.find((l) => l.arms.some((a) => a.id === String(i + 1)))
    assert.deepEqual(link.parents, [String(i), String(100 + i)])
  }
  assert.ok(links.some((l) => l.parents.includes('202') && !l.arms.length))
  assert.ok(links.some((l) => l.parents.includes('203') && l.arms[0].id === '204'))
})

test('GEDCOM avec ancêtres communs et parents de générations décalées', () => {
  const records = [1, 2, 3, 4, 5].map((id) => '0 @I' + id + '@ INDI\n1 NAME Personne ' + id)
  const data = parse(
    [
      ...records,
      '0 @F1@ FAM\n1 HUSB @I1@\n1 CHIL @I2@\n1 CHIL @I3@',
      '0 @F2@ FAM\n1 WIFE @I3@\n1 CHIL @I4@',
      '0 @F3@ FAM\n1 HUSB @I2@\n1 WIFE @I4@\n1 CHIL @I5@',
      '0 TRLR',
    ].join('\n'),
  )
  for (const [root, wide] of [
    [data[0], true],
    [data[1], true],
    [data[4], false],
  ]) {
    const chart = ancestry(data, root, wide)
    assert.equal(chart.nodes.length, 5)
    assert.equal(new Set(chart.nodes.map((n) => n.person.id)).size, 5)
    assert.equal(edgeCount(chart, root), 5)
    assert.equal(chart.cycle, false)
  }
})

test('cinq générations avec les conjoints de l’oncle et de ses enfants', () => {
  const people = [
    person(1, 2),
    person(2, 3),
    person(3, 4),
    person(4, 5),
    person(5, 6),
    person(6),
    { ...person(7, 3), partners: ['8'] },
    person(8, 20),
    person(9, 7, 8),
    person(10, 7, 8),
    { ...person(11, 7, 8), partners: ['14'] },
    person(12, 9, 13),
    person(13),
    person(14),
    person(15, 10, 16),
    person(16),
    person(20),
    person(21, 8),
  ]
  const { nodes } = ancestry(people, people[0], true, 5)
  const byId = new Map(nodes.map((n) => [n.person.id, n]))
  assert.equal(byId.size, nodes.length)
  assert.ok(!byId.has('20') && !byId.has('21'))
  const links = familyLinks(nodes, people[0])
  for (const [a, b, count] of [
    ['7', '8', 3],
    ['9', '13', 1],
    ['10', '16', 1],
    ['11', '14', 0],
  ]) {
    const left = byId.get(a),
      right = byId.get(b)
    assert.ok(left.side && right.side)
    assert.equal(left.y, right.y)
    assert.ok(right.x - left.x >= 148 * cardScale(left.level))
    const unions = links.filter((link) => link.parents.includes(a) && link.parents.includes(b))
    assert.equal(unions.length, 1)
    assert.equal(unions[0].arms.length, count)
  }
  assert.equal(
    ancestry(people, people[0], true, 5, 1).nodes.some((n) => n.person.id === '8'),
    false,
  )
})

test('deux cousins de générations différentes restent reliés à leur enfant', () => {
  const people = [
    person(1, 2),
    person(2, 3),
    person(3),
    person(4, 3),
    person(5, 3),
    person(6, 5),
    person(7, 4, 6),
  ]
  const { nodes } = ancestry(people, people[0], true, 5)
  const link = familyLinks(nodes, people[0]).find((l) => l.arms.some((a) => a.id === '7'))
  assert.deepEqual(link.parents.sort(), ['4', '6'])
})

import { closeFamily } from '../frontend/src/app/domain/genealogy/close-family.ts'

test('les enfants sont rangés par naissance dans Proches et Avec cousins', () => {
  const parents = [{ ...person(1), partners: ['2'] }, person(2)]
  const children = ['', '1999-10-24', '2 FEB 1999', '01/02/1999', 'ABT 1980', '2 FEB 1999'].map(
    (birth, i) => ({ ...person(i + 3, 1, 2), birth }),
  )
  const data = [...parents, ...children]
  const close = closeFamily(data[0], children, () => [data[1]])
  const wide = ancestry(data, data[0], true)
  for (const chart of [close, wide]) {
    const ids = chart.nodes
      .filter((n) => n.person.parents.length)
      .sort((a, b) => a.x - b.x)
      .map((n) => n.person.id)
    assert.deepEqual(ids, ['7', '6', '5', '8', '4', '3'])
  }
  assert.equal(children[0].id, '3')
})

test('la personne de départ et ses cousins gardent leur rang avec leurs conjoints', () => {
  const data = [
    { ...person(1, 2, 3), birth: '1980' },
    person(2, 7, 8),
    person(3),
    { ...person(4, 2, 3), birth: '1990' },
    { ...person(5, 3, 2), birth: '1970', partners: ['6'] },
    person(6),
    person(7),
    person(8),
    person(9, 7, 8),
    person(10),
    { ...person(11, 9, 10), birth: '1989' },
    { ...person(12, 9, 10), birth: '1981' },
  ]
  const chart = ancestry(data, data[0], true)
  const x = (id) => chart.nodes.find((n) => n.person.id === String(id)).x
  assert.ok(x(5) < x(6) && x(6) < x(1) && x(1) < x(4))
  assert.equal(x(1), chart.center)
  assert.ok(x(12) < x(11))
})

test('les dates des conjoints ne renversent pas la fratrie visible', () => {
  const data = [
    person(1),
    person(2),
    person(3),
    { ...person(4, 1), birth: '1985', partners: ['6'] },
    { ...person(5, 1), birth: '1975', partners: ['7'] },
    { ...person(6, 2, 3), birth: '1974' },
    { ...person(7, 2, 3), birth: '1980' },
  ]
  const { nodes } = ancestry(data, data[0], true)
  const ids = nodes
    .filter((n) => n.level === -1)
    .sort((a, b) => a.x - b.x)
    .map((n) => n.person.id)
  assert.deepEqual(ids, ['5', '7', '4', '6'])
})

import { groupOccurrences } from '../frontend/src/app/domain/genealogy/occurrences.ts'
import { countConflicts } from '../frontend/src/app/domain/genealogy/placement-quality.ts'

test('les branches déployées gardent une seule identité et leurs propres filiations', () => {
  const data = [
    person(1, 2, 3),
    person(2, 4, 5),
    person(3, 4, 5),
    person(4, 6),
    person(5),
    person(6),
  ]
  const original = JSON.stringify(data)
  for (const wide of [false, true]) {
    const chart = ancestry(data, data[0], wide, 0, 0, true)
    const groups = groupOccurrences(chart.nodes)
    assert.equal(groups.size, 6)
    for (const p of data.slice(3)) {
      const copies = groups.get(p.id)
      assert.equal(copies.length, 2)
      assert.notEqual(copies[0].key, copies[1].key)
      assert.ok(copies.every((c) => c.person === p))
    }
    assert.equal(chart.nodes.length, 9)
    assert.equal(edgeCount(chart, data[0]), 8)
    assert.equal(chart.cycle, false)
    assert.equal(ancestry(data, data[0], wide, 0, 0, false).nodes.length, 6)
  }
  assert.equal(JSON.stringify(data), original)
})
test('un même ancêtre peut apparaître à des générations différentes selon le chemin', () => {
  const data = [person(1, 2, 3), person(2, 4), person(3, 5), person(4), person(5, 4)]
  const chart = ancestry(data, data[0], false, 0, 0, true)
  assert.deepEqual(
    groupOccurrences(chart.nodes)
      .get('4')
      .map((n) => n.level)
      .sort(),
    [2, 3],
  )
  assert.equal(edgeCount(chart, data[0]), 5)
  const limited = ancestry(data, data[0], false, 2, 0, true)
  assert.equal(limited.nodes.length, 5)
  assert.equal(limited.available, 3)
  assert.equal(edgeCount(limited, data[0]), 4)
})
test('le déploiement ne transforme pas une boucle en ancêtres communs', () => {
  const data = [person(1, 2), person(2, 1)]
  const chart = ancestry(data, data[0], true, 0, 0, true)
  assert.equal(chart.cycle, true)
  assert.equal(chart.nodes.length, 2)
})
test('le regroupement protège des ascendances exponentielles sans perdre les fiches', () => {
  const data = [person(1, 2, 3)]
  for (let i = 2; i < 30; i += 2)
    for (const id of [i, i + 1]) data.push(i === 28 ? person(id) : person(id, i + 2, i + 3))
  const chart = ancestry(data, data[0], false, 0, 0, true)
  assert.equal(chart.overflow, true)
  assert.equal(chart.nodes.length, data.length)
  assert.equal(ancestry(data, data[0], false, 4, 0, true).overflow, false)
})
test('deux fratries alignées conservent des segments distincts', () => {
  const data = [
    person(1),
    person(2, 1),
    person(3, 1),
    ...Array.from({ length: 12 }, (_, i) => person(i + 4, i < 8 ? 2 : 3)),
  ]
  const chart = ancestry(data, data[0], true, 0, 0, true)
  assert.equal(countConflicts(chart.nodes), 0)
})

test('les proches avec un parent commun restent reliés à leur propre occurrence', () => {
  const first = { ...person(1, 3), partners: ['2'] }
  const second = { ...person(2, 3), partners: ['1'] }
  const parent = person(3)
  const data = [first, second, parent]
  const chart = closeFamily(first, [], (ids) => ids.map((id) => data.find((p) => p.id === id)))
  const copies = groupOccurrences(chart.nodes).get('3')
  assert.equal(copies.length, 2)
  assert.equal(new Set(copies.map((c) => c.key)).size, 2)
  assert.ok(copies.every((c) => c.person === parent))
  assert.equal(familyLinks(chart.nodes, first).filter((l) => l.arms.length).length, 2)
})
