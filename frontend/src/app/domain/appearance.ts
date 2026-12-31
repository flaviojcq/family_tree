import type { LinkStyle } from './genealogy/router'
import type { Person } from './person'
import { color } from './presentation'

export const palettes = {
  Forêt: ['#246352', '#d59836'],
  Méditerranée: ['#17697a', '#c86847'],
  Automne: ['#75823c', '#b15e32'],
  Provençale: ['#91b49b', '#9980b9'],
  Monochrome: ['#235646', '#a0ccb1'],
} as const
export const sizes = { Compacte: 0.8, Normale: 1, Grande: 1.24 }
export const fields = {
  given: 'Prénoms',
  surname: 'Noms',
  dates: 'Dates',
  place: 'Lieux',
  photos: 'Photos',
}
export const markers = {
  avatar: 'Forme des avatars',
  colors: 'Couleurs',
  stripe: 'Liseré',
  symbol: 'Symboles',
  shape: 'Forme des cartes',
}
export const themes = ['Clair', 'Sombre', 'Automatique'] as const
export const backgrounds = ['Uni', 'Pointillé', 'Quadrillé'] as const
export const extras = {
  font: 'Originale',
  frame: 'Original',
  text: 1,
  spaceX: 1,
  spaceY: 1,
  stroke: 2.6,
  opacity: 1,
  wire: '',
  paper: '',
  pattern: 19,
  contrast: false,
  reduce: false,
  adaptive: true,
  dateFormat: 'Années',
  highlight: 'Ascendants',
  mapOpacity: 1,
  mapScale: 1,
  lifeSpan: false,
  step: 0,
}
export const choices = {
  font: ['Originale', 'Moderne', 'Livre', 'Lecture facile'],
  frame: ['Original', 'Minimaliste', 'Contour', 'Arrondi', 'Rectangle', 'Portrait'],
  dateFormat: ['Années', 'Généalogique', 'Détaillé', 'Naissance'],
  highlight: ['Ascendants', 'Parents', 'Descendants', 'Lignée directe', 'Aucun'],
}
export interface Appearance extends Readonly<typeof extras> {
  link: LinkStyle
  theme: (typeof themes)[number]
  background: (typeof backgrounds)[number]
  size: keyof typeof sizes
  palette: keyof typeof palettes | 'Personnalisée'
  male: string
  female: string
  remember: boolean
}
export type Options = Appearance & Record<keyof typeof fields | keyof typeof markers, boolean>
export const original: Options = {
  ...extras,
  link: 'curved',
  theme: 'Clair',
  background: 'Pointillé',
  size: 'Normale',
  palette: 'Forêt',
  male: '#246352',
  female: '#d59836',
  remember: false,
  avatar: false,
  colors: false,
  stripe: false,
  symbol: false,
  shape: false,
  given: true,
  surname: true,
  dates: true,
  place: false,
  photos: false,
}
export function pair(s: Options) {
  return s.palette === 'Personnalisée' ? [s.male, s.female] : palettes[s.palette]
}

export function accent(p: Person, s: Options) {
  const [male, female] = pair(s)
  return p.sex === 'M' ? male : p.sex === 'F' ? female : '#919c9a'
}

export function avatarColor(p: Person, s: Options) {
  return s.colors ? accent(p, s) : color(p)
}
export function ink(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#101b19' : '#ffffff'
}

export const fonts: Record<string, string> = {
  Originale: 'Georgia,serif',
  Moderne: 'system-ui,sans-serif',
  Livre: 'Palatino Linotype,Palatino,serif',
  'Lecture facile': 'Verdana,sans-serif',
}
export const presets: Record<string, Partial<Options>> = {
  Racines: {},
  Héritage: {
    paper: '#f3ebdb',
    wire: '#8d7052',
    background: 'Uni',
    font: 'Livre',
    dateFormat: 'Généalogique',
    frame: 'Contour',
    stroke: 2,
  },
  Minimaliste: {
    frame: 'Minimaliste',
    font: 'Moderne',
    background: 'Uni',
    dates: false,
    stroke: 1.8,
  },
  Nocturne: { theme: 'Sombre', wire: '#a2c9b6', background: 'Uni', frame: 'Arrondi' },
  Exploration: {
    size: 'Compacte',
    link: 'square',
    font: 'Moderne',
    frame: 'Rectangle',
    dates: false,
    adaptive: true,
  },
  'Lecture facile': {
    font: 'Lecture facile',
    text: 1.15,
    size: 'Grande',
    contrast: true,
    reduce: true,
    background: 'Uni',
    stroke: 3.5,
  },
  'Album de famille': {
    photos: true,
    frame: 'Portrait',
    size: 'Grande',
    background: 'Uni',
    paper: '#f9f4ed',
  },
}
export function displayedDates(p: Person, format: string) {
  const [birth, death] = [p.birth, p.death].map((d) => d.match(/\d{4}/)?.[0] || d || '…')
  if (format === 'Généalogique') return '° ' + birth + (p.death ? '  † ' + death : '')
  if (format === 'Naissance') return birth
  if (format === 'Détaillé') return [p.birth || '…', p.death || '…'].join(' – ')
  return birth + ' – ' + death
}
