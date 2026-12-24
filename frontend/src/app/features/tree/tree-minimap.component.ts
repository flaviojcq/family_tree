import { Component, ChangeDetectionStrategy, computed, input, output, signal } from '@angular/core'
import { height, radius } from '../../domain/genealogy/geometry'
import { mapBounds } from './tree-navigation'
import type { TreeChart, WindowBounds, Point } from './tree-navigation'

@Component({
  selector: 'tree-minimap',
  templateUrl: './tree-minimap.component.html',
  styleUrl: './tree-minimap.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreeMinimapComponent {
  readonly chart = input.required<TreeChart>()
  readonly links = input.required<{ outline: string }[]>()
  readonly area = input.required<WindowBounds>()
  readonly navigate = output<Point>()
  readonly timeline = input(false)
  private readonly treeOpen = signal(true)
  private readonly timelineOpen = signal(false)
  readonly open = computed(() => (this.timeline() ? this.timelineOpen() : this.treeOpen()))
  toggle() {
    const state = this.timeline() ? this.timelineOpen : this.treeOpen
    state.update((open) => !open)
  }
  private readonly frozen = signal<ReturnType<typeof mapBounds> | null>(null)
  readonly bounds = computed(() => this.frozen() ?? mapBounds(this.chart(), this.area()))
  readonly connections = computed(() =>
    this.links()
      .map((link) => link.outline)
      .join(' '),
  )
  readonly cards = computed(() =>
    this.chart().nodes.map((node) => ({
      x: node.x - radius(node),
      y: node.y - height(node),
      width: 2 * radius(node),
      height: 2 * height(node),
    })),
  )
  private drag?: { id: number; inverse: DOMMatrix; offset: Point; moved: boolean }

  start(event: PointerEvent) {
    const svg = event.currentTarget as SVGSVGElement
    if (event.button !== 0 || !event.isPrimary) return
    const inverse = svg.getScreenCTM()?.inverse()
    if (!inverse) return
    const point = this.project(event, inverse)
    const { x, y, width, height } = this.area()
    const inside = point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height
    const offset = inside
      ? { x: x + width / 2 - point.x, y: y + height / 2 - point.y }
      : { x: 0, y: 0 }
    // Freeze the projection while dragging beyond the current bounds.
    this.frozen.set(this.bounds())
    svg.setPointerCapture(event.pointerId)
    this.drag = { id: event.pointerId, inverse, offset, moved: false }
    if (!inside) this.navigate.emit(point)
  }
  private project(event: PointerEvent, inverse: DOMMatrix) {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse)
    return { x, y }
  }
  pan(event: PointerEvent) {
    const drag = this.drag
    if (!drag || drag.id !== event.pointerId) return
    const point = this.project(event, drag.inverse)
    drag.moved = true
    this.navigate.emit({ x: point.x + drag.offset.x, y: point.y + drag.offset.y })
  }
  stop(event: PointerEvent) {
    const drag = this.drag
    if (!drag || drag.id !== event.pointerId) return
    if (event.type === 'pointerup' && !drag.moved)
      this.navigate.emit(this.project(event, drag.inverse))
    this.drag = undefined
    this.frozen.set(null)
  }
}
