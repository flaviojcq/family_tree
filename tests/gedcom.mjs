import test from 'node:test'
import assert from 'node:assert/strict'
import { readArchive, changeEvent } from '../frontend/src/app/domain/history.ts'
import { reviewEvidence } from '../frontend/src/app/domain/evidence.ts'
import { enrich, planImport } from '../frontend/src/app/application/import-plan.ts'
import { readFileText } from '../frontend/src/app/infrastructure/read-file.ts'
const source = [
  '0 HEAD',
  '1 CHAR UTF-8',
  '0 @I1@ INDI',
  '1 NAME Éloïse /Martin/',
  '1 BIRT',
  '2 DATE ABT 1900',
  '2 PLAC Paris',
  '1 BIRT',
  '2 DATE 1901',
  '1 DEAT',
  '2 DATE 1970',
  '2 PLAC Dijon',
  '2 NOTE Première',
  '3 CONC  phrase',
  '3 CONT Deuxième',
  '2 SOUR @S1@',
  '3 PAGE 42',
  '1 NOTE @N1@',
  '1 _CUSTOM original',
  '0 @N1@ NOTE Carnet',
  '1 CONT familial',
  '0 @S1@ SOUR',
  '1 TITL Registre',
  '0 TRLR',
].join('\r\n')
test('GEDCOM, citations, lieux, continuations, divergences et source exacte après export', () => {
  const archive = readArchive(source)
  const restored = readArchive(JSON.stringify(archive))
  assert.deepEqual(restored, archive)
  assert.equal(restored.gedcom, source)
  assert.equal(restored.people[0].birth, '')
  assert.equal(restored.people[0].place, 'Paris')
  const death = restored.events.find((e) => e.category === 'death')
  assert.equal(death.place, 'Dijon')
  assert.equal(death.story, 'Première phrase\nDeuxième\nSource · Registre · 42')
  assert.equal(restored.events.at(-1).story, 'Carnet\nfamilial')
  assert.equal(restored.events[0].date, 'ABT 1900')
  assert.equal(restored.events[1].date, '1901')
  assert.ok(reviewEvidence(restored).warnings.has('@I1@'))
  assert.ok(planImport(archive, restored).tags.includes('_CUSTOM'))
})
test('un changement de date laisse la fiche et le texte source intacts', () => {
  const archive = readArchive(source)
  const event = archive.events.find((e) => e.category === 'death')
  const edited = changeEvent(archive, event, { ...event, date: '1972' })
  assert.equal(edited.people[0].death, '1970')
  assert.equal(edited.gedcom, source)
  assert.match(reviewEvidence(edited).warnings.get('@I1@').join(' '), /1970 · 1972/)
})
test('enrichissement sans écrasement, reproductible et refusé si identité différente', () => {
  const incoming = readArchive(source)
  const current = readArchive(JSON.stringify(incoming.people))
  current.events[0].story = 'Texte personnel'
  const result = enrich(current, incoming)
  assert.equal(result.events[0].story, 'Texte personnel')
  assert.deepEqual(enrich(result, incoming), result)
  assert.throws(() => enrich(result, readArchive(source.replace('Martin', 'Leroy'))))
})
test('références invalides, rupture de niveau et encodage inconnu', async () => {
  assert.throws(() => readArchive(source + '\n0 @F@ FAM\n1 CHIL @absent@'))
  assert.throws(() => readArchive('0 @A@ INDI\n3 NAME Exemple'))
  await assert.rejects(readFileText(new File(['0 HEAD\n1 CHAR ANSEL'], 'a.ged')))
  assert.equal(await readFileText(new File([source], 'a.ged')), source)
})

test('un lieu manquant est ajouté à un ancien décès sans dupliquer cet événement', () => {
  const incoming = readArchive('0 @I@ INDI\n1 NAME Ada\n1 DEAT\n2 DATE 1950\n2 PLAC Dijon')
  const current = readArchive(JSON.stringify(incoming.people))
  const result = enrich(current, incoming)
  assert.equal(result.events.length, 1)
  assert.equal(result.events[0].place, 'Dijon')
  assert.equal(current.events[0].place, '')
  assert.equal(planImport(current, incoming, false).canEnrich, false)
})
