import { it, expect } from 'vitest'
import { reviewEvidence } from '../../frontend/src/app/domain/evidence'
import { readArchive } from '../../frontend/src/app/domain/history'
it('affiche la seule date disponible sans modifier la fiche', () => {
  const archive = readArchive('0 @A@ INDI\n1 BIRT\n2 DATE 1920')
  archive.people[0].birth = ''
  const result = reviewEvidence(archive)
  expect(result.people[0].birth).toBe('1920')
  expect(result.warnings.size).toBe(0)
  expect(archive.people[0].birth).toBe('')
})
