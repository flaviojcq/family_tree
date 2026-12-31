import type { Point } from './tree-navigation'
export class Pinch {
  private points = new Map<number, Point>()
  start(event: PointerEvent) {
    if (event.pointerType !== 'touch' || this.points.size >= 2) return false
    this.points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (this.points.size !== 2) return false
    const view = event.currentTarget as HTMLElement
    this.points.forEach((_, id) => view.setPointerCapture(id))
    return true
  }
  move(event: PointerEvent) {
    if (!this.points.has(event.pointerId)) return
    const before = this.measure()
    this.points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const after = this.measure()
    if (!before || !after) return
    return { before, after, ratio: after.distance / before.distance }
  }
  stop(event: PointerEvent) {
    this.points.delete(event.pointerId)
  }
  private measure() {
    const [a, b] = this.points.values()
    if (a && b)
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      }
    return undefined
  }
}
