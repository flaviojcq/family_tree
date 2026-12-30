import { original, palettes, sizes, themes, backgrounds, type Options } from '../domain/appearance'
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
    const saved = JSON.parse(raw)
    const valid =
      saved &&
      ['curved', 'square'].includes(saved.link) &&
      themes.includes(saved.theme) &&
      backgrounds.includes(saved.background) &&
      Object.hasOwn(sizes, saved.size) &&
      (saved.palette === 'Personnalisée' || Object.hasOwn(palettes, saved.palette)) &&
      [saved.male, saved.female].every((c) => typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c)) &&
      Object.entries(original).every(([name, value]) => typeof saved[name] === typeof value)
    return valid ? saved : original
  } catch {
    return original
  }
}
export function saveAppearance(value: Options) {
  if (value.remember) localStorage.setItem(key, JSON.stringify(value))
  else localStorage.removeItem(key)
}
