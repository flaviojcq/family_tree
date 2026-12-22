import type { Person } from './person'
export function initials(p: Person) {
  const words = p.name.split(/\s+/)
  return (words[0][0] + (words.length > 1 ? words.at(-1)![0] : '')).toUpperCase()
}
export function color(p: Person) {
  return ['#f5dccc', '#cfe4dc', '#e4dff5', '#f4e7bc', '#dbe7f3'][p.name.charCodeAt(0) % 5]
}
