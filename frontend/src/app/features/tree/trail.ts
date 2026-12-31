import { signal } from '@angular/core'
import type { Camera } from './tree-navigation'
export interface Visit {
  id: string
  mode: 'family' | 'ancestors' | 'cousins'
  timeline: boolean
  expanded: boolean
  depth: number
  limit: number
  factor: number
  camera: Camera
}
export class Trail {
  readonly back = signal<Visit[]>([])
  readonly forward = signal<Visit[]>([])
  record(current: Visit) {
    this.back.update((items) => [current, ...items.slice(0, 49)])
    this.forward.set([])
  }
  step(current: Visit, reverse: boolean) {
    const [from, to] = reverse ? [this.back, this.forward] : [this.forward, this.back]
    const [visit, ...rest] = from()
    if (visit) {
      from.set(rest)
      to.update((items) => [current, ...items])
    }
    return visit
  }
}
