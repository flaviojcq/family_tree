import type { Person } from '../domain/person'
import { initialArchive } from '../domain/history'

export function example() {
  const people: Person[] = [
    {
      id: '1',
      name: 'Camille Moreau',
      sex: 'F',
      birth: '1986',
      place: 'Lyon',
      death: '',
      parents: ['3', '4'],
      partners: ['2'],
    },
    {
      id: '2',
      name: 'Gabriel Laurent',
      sex: 'M',
      birth: '1984',
      place: 'Annecy',
      death: '',
      parents: ['5', '6'],
      partners: ['1'],
    },
    {
      id: '3',
      name: 'Alain Moreau',
      birth: '1954',
      place: 'Dijon',
      death: '',
      parents: ['10', '11'],
      partners: ['4'],
    },
    {
      id: '4',
      name: 'Élise Bernard',
      birth: '1957',
      place: 'Lyon',
      death: '',
      parents: [],
      partners: ['3'],
    },
    {
      id: '5',
      name: 'Henri Laurent',
      birth: '1950',
      place: 'Chambéry',
      death: '2021',
      parents: [],
      partners: ['6'],
    },
    {
      id: '6',
      name: 'Rose Martin',
      birth: '1953',
      place: 'Annecy',
      death: '',
      parents: [],
      partners: ['5'],
    },
    {
      id: '7',
      name: 'Louise Laurent',
      birth: '2010',
      place: 'Lyon',
      death: '',
      parents: ['1', '2'],
      partners: [],
    },
    {
      id: '8',
      name: 'Jules Laurent',
      birth: '2013',
      place: 'Lyon',
      death: '',
      parents: ['1', '2'],
      partners: [],
    },
    {
      id: '9',
      name: 'Alice Laurent',
      birth: '2017',
      place: 'Lyon',
      death: '',
      parents: ['1', '2'],
      partners: [],
    },
    {
      id: '10',
      name: 'Marcel Moreau',
      birth: '1923',
      place: 'Dijon',
      death: '1999',
      parents: [],
      partners: ['11'],
    },
    {
      id: '11',
      name: 'Jeanne Petit',
      birth: '1927',
      place: 'Beaune',
      death: '2016',
      parents: [],
      partners: ['10'],
    },
    {
      id: '12',
      name: 'Hugo Moreau',
      birth: '1989',
      place: 'Lyon',
      death: '',
      parents: ['3', '4'],
      partners: [],
    },
  ]
  return initialArchive(people)
}

export function period(people: Person[]) {
  const dates = people
    .flatMap((p) => [p.birth, p.death])
    .map((d) => Number(d.match(/\d{4}/)?.[0]))
    .filter(Boolean)
  if (!dates.length) return ''
  return dates.reduce((a, b) => Math.min(a, b)) + ' – ' + dates.reduce((a, b) => Math.max(a, b))
}
