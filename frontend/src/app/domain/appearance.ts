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
export interface Appearance {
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
