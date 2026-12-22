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
