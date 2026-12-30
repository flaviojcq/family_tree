import type { Person } from '../person'

export interface HiddenRelatives {
  count: number
  ancestorsOnly: boolean
}

// Compare canonical identities so a repeated ancestor never counts as missing.
export function hiddenRelatives(people: Person[], visible: ReadonlyMap<string, unknown>) {
  const result = new Map<string, HiddenRelatives>()
  const missingChildren = new Map<string, number>()
  for (const child of people) {
    if (visible.has(child.id)) continue
    for (const id of child.parents) missingChildren.set(id, (missingChildren.get(id) ?? 0) + 1)
  }
  const missing = (ids: string[]) => ids.filter((id) => !visible.has(id)).length
  for (const person of people) {
    if (!visible.has(person.id)) continue
    const others = missing(person.partners) + (missingChildren.get(person.id) ?? 0)
    const count = missing(person.parents) + others
    if (count) result.set(person.id, { count, ancestorsOnly: others === 0 })
  }
  return result
}
