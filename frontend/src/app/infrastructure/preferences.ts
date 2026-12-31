import {
  extras,
  choices,
  original,
  palettes,
  sizes,
  themes,
  backgrounds,
  type Options,
} from '../domain/appearance'
export function loadFavorite() {
  try {
    return localStorage.getItem('racines.home') ?? ''
  } catch {
    return ''
  }
}
export function saveFavorite(id: string) {
  localStorage.setItem('racines.home', id)
}

const key = 'racines.appearance'
export function loadAppearance(): Options {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return original
    return parseStyle(JSON.parse(raw)) ?? original
  } catch {
    return original
  }
}
export function saveAppearance(value: Options) {
  if (value.remember) localStorage.setItem(key, JSON.stringify(value))
  else localStorage.removeItem(key)
}

export function parseStyle(raw: unknown): Options | null {
  if (!raw || typeof raw !== 'object') return null
  const saved = { ...extras, ...raw } as Options
  if (
    !Object.entries(original).every(([key, v]) => typeof saved[key as keyof Options] === typeof v)
  )
    return null
  if (
    !['curved', 'square'].includes(saved.link) ||
    !themes.includes(saved.theme) ||
    !backgrounds.includes(saved.background) ||
    !Object.hasOwn(sizes, saved.size)
  )
    return null
  if (saved.palette !== 'Personnalisée' && !Object.hasOwn(palettes, saved.palette)) return null
  if (
    ![saved.male, saved.female, saved.paper || '#ffffff', saved.wire || '#ffffff'].every((c) =>
      /^#[a-f0-9]{6}$/i.test(c),
    )
  )
    return null
  if (
    !Object.entries(choices).every(([k, list]) => list.includes(saved[k as keyof typeof choices]))
  )
    return null
  if (
    ![saved.spaceX, saved.spaceY].every((value) => value >= 1 && value <= 1.6) ||
    saved.mapScale < 0.7 ||
    saved.mapScale > 1.3 ||
    saved.text < 0.85 ||
    saved.text > 1.2 ||
    saved.stroke < 1 ||
    saved.stroke > 5 ||
    saved.pattern < 10 ||
    saved.pattern > 50 ||
    ![0, 1, 5, 10, 25].includes(saved.step) ||
    ![saved.opacity, saved.mapOpacity].every((v) => v >= 0.3 && v <= 1)
  )
    return null
  return Object.fromEntries(
    Object.keys(original).map((k) => [k, saved[k as keyof Options]]),
  ) as unknown as Options
}
export interface NamedStyle {
  name: string
  options: Options
}
export function loadStyles(): NamedStyle[] {
  try {
    const list = JSON.parse(localStorage.getItem('racines.styles') ?? '[]')
    if (Array.isArray(list))
      return list.flatMap((item) => {
        const options = parseStyle(item?.options)
        return options && typeof item.name === 'string' ? [{ name: item.name, options }] : []
      })
  } catch {
    return []
  }
  return []
}
export function saveStyles(list: NamedStyle[]) {
  localStorage.setItem('racines.styles', JSON.stringify(list))
}
