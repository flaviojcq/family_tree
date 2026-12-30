import { type Card, nodeScale, radius, halfHeight } from './geometry.ts'

export type LinkStyle = 'curved' | 'square'

// Vertical tangents keep the branches aligned with both cards.
export function connector(x: number, y: number, endX: number, endY: number) {
  const mid = (y + endY) / 2
  return ` C${x} ${mid} ${endX} ${mid} ${endX} ${endY}`
}

// Horizontal motion is confined to the space between generations.
// For a link spanning several rows, cross each row in a clear vertical lane.
export function makeRouter(nodes: Card[]) {
  const rows = new Map<number, Card[]>()
  for (const node of nodes) {
    if (!rows.has(node.y)) rows.set(node.y, [])
    rows.get(node.y)!.push(node)
  }
  const levels = [...rows.keys()].sort((a, b) => a - b)
  for (const xs of rows.values()) xs.sort((a, b) => a.x - b.x)
  function lane(x: number, y: number) {
    for (const card of rows.get(y)!) {
      const clearance = radius(card) + 6
      if (Math.abs(x - card.x) < clearance) return card.x + (x < card.x ? -clearance : clearance)
    }
    return x
  }
  const bounds = new Map(levels.map((y) => [y, halfHeight * nodeScale(rows.get(y)![0])]))
  function route(x: number, y: number, endX: number, endY: number) {
    let path = 'M' + x + ' ' + y
    let px = x,
      py = y
    function bend(toX: number, toY: number) {
      path += px === toX ? ` V${toY}` : connector(px, py, toX, toY)
      px = toX
      py = toY
    }
    for (const row of levels) {
      const h = bounds.get(row)!
      if (row - h <= y || row + h >= endY) continue
      const target = x + ((endX - x) * (row - y)) / (endY - y)
      bend(lane(target, row), row - h - 9)
      py = row + h + 9
      path += ' V' + py
    }
    bend(endX, endY)
    return path
  }
  return { route, bounds }
}
