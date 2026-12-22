import { type Card, cardScale, radius, halfHeight } from './geometry.ts'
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
  const bounds = new Map(levels.map((y) => [y, halfHeight * cardScale(rows.get(y)![0].level)]))
  type Bar = { left: number; right: number; source: number; drops: number[]; rank: number }
  function overlaps(a: Bar, b: Bar) {
    return a.left <= b.right + 12 && a.right >= b.left - 12
  }
  // With a above b, a can cut b's stem, and b can cut a's drops.
  function crossings(a: Bar, b: Bar) {
    return (
      Number(b.source >= a.left && b.source <= a.right) +
      a.drops.filter((x) => x >= b.left && x <= b.right).length
    )
  }
  function rails(y: number, bars: Bar[]) {
    const next = levels.find((row) => row > y)!
    const start = y + bounds.get(y)! + 18
    const end = next - bounds.get(next)! - 8
    const order: Bar[] = []
    function insert(bar: Bar) {
      // Moving past another family reverses just that pair's crossings.
      let best = 0,
        cost = 0,
        lowest = 0
      for (const [i, other] of order.entries()) {
        if (!overlaps(bar, other)) continue
        cost += crossings(other, bar) - crossings(bar, other)
        if (cost < lowest) {
          lowest = cost
          best = i + 1
        }
      }
      order.splice(best, 0, bar)
    }
    for (const bar of bars) insert(bar)
    // Reconsider earlier choices now that the full row is known.
    for (const bar of bars) {
      order.splice(order.indexOf(bar), 1)
      insert(bar)
    }
    // Disjoint sibling bars can share a track.
    let maxRank = 0
    for (const [i, bar] of order.entries()) {
      for (let j = 0; j < i; j++)
        if (overlaps(bar, order[j])) bar.rank = Math.max(bar.rank, order[j].rank + 1)
      maxRank = Math.max(maxRank, bar.rank)
    }
    return bars.map((bar) => start + ((end - start) * (bar.rank + 1)) / (maxRank + 2))
  }
  function route(x: number, y: number, endX: number, endY: number) {
    let path = 'M' + x + ' ' + y
    let px = x,
      py = y
    function bend(toX: number, toY: number) {
      const mid = (py + toY) / 2
      if (px !== toX) path += ' V' + mid + ' H' + toX
      path += ' V' + toY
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
  return { route, rails, bounds, levels }
}
