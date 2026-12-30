import type { Person } from '../person'

export type Card = {
  person: Person
  x: number
  y: number
  side: boolean
  level?: number
  size?: number
}
export const cardScale = (level = 0) => 0.68 + 0.32 * 0.72 ** Math.max(0, level)
export const halfHeight = 74
export const sideWidth = 148
export const sideHeight = 100
export const nodeScale = (node: Card) => cardScale(node.level) * (node.size ?? 1)
export const radius = (node: Card) => (node.side ? sideWidth / 2 : cardWidth / 2) * nodeScale(node)
export const height = (node: Card) => (node.side ? sideHeight / 2 : halfHeight) * nodeScale(node)
export function parentOrder(a: Person, b: Person) {
  const rank = (p: Person) => (p.sex === 'M' ? 0 : p.sex === 'F' ? 2 : 1)
  return rank(a) - rank(b)
}

export const pairGap = 202
export const cardWidth = 184
