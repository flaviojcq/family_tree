export interface Person {
  id: string
  name: string
  birth: string
  death: string
  place: string
  parents: string[]
  partners: string[]
  sex?: string
  given?: string
  surname?: string
}

export function nameParts(p: Person) {
  if (typeof p.given === 'string' && typeof p.surname === 'string' && (p.given || p.surname)) {
    return { given: p.given, surname: p.surname }
  }
  // Older exports only retained the display name. Prefer a capitalized suffix.
  const words = p.name.trim().split(/\s+/)
  if (words.length === 1) return { given: p.name, surname: '' }
  let i = words.length - 1
  const upper = (s: string) => /\p{Lu}/u.test(s) && !/\p{Ll}/u.test(s)
  if (upper(words[i]) && !words.every(upper)) {
    while (i > 1 && upper(words[i - 1])) i--
  }
  while (i > 1 && /^(de|du|des|la|le|d['’]|van|von|der|den|del|da|dos|di)$/i.test(words[i - 1])) i--
  return { given: words.slice(0, i).join(' '), surname: words.slice(i).join(' ') }
}

export const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export const years = (p: Person) =>
  [p.birth, p.death].map((x) => x.match(/\d{4}/)?.[0] || x || '…').join(' – ')
