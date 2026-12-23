import {
  Component,
  ChangeDetectionStrategy,
  computed,
  input,
  signal,
  linkedSignal,
  viewChild,
  afterNextRender,
  inject,
  DestroyRef,
} from '@angular/core'
import type { ElementRef } from '@angular/core'
import { fitRatio, visibleArea, zoomAt } from './tree-navigation'
import type { Camera, Point, TreeChart } from './tree-navigation'
import { TreeMinimapComponent } from './tree-minimap.component'

@Component({
  selector: 'tree-viewport',
  imports: [TreeMinimapComponent],
  templateUrl: './tree-viewport.component.html',
  styleUrl: './tree-viewport.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreeViewportComponent {
  readonly chart = input.required<TreeChart>()
  readonly links = input.required<{ outline: string }[]>()
  private readonly view = viewChild.required<ElementRef<HTMLElement>>('view')
  private readonly destroy = inject(DestroyRef)
  private readonly size = signal({ width: 1, height: 1 })
  private readonly mode = linkedSignal<'auto' | 'fit' | Camera>(() => {
    this.chart()
    return 'auto'
  })
  readonly camera = computed<Camera>(() => {
    const state = this.mode()
    if (typeof state !== 'string') return state
    const chart = this.chart()
    const ratio = fitRatio(chart, this.size())
    if (state === 'fit') return { x: chart.width / 2, y: chart.height / 2, zoom: ratio }
    const zoom = Math.max(0.65, ratio)
    return {
      x: chart.width * zoom <= this.size().width ? chart.width / 2 : chart.center,
      y: chart.height * zoom <= this.size().height ? chart.height / 2 : chart.focusY,
      zoom,
    }
  })
  readonly area = computed(() => visibleArea(this.camera(), this.size()))
  readonly translation = computed(() => {
    const { x, y } = this.area()
    const { zoom } = this.camera()
    return 'translate(' + -x * zoom + 'px,' + -y * zoom + 'px)'
  })
  private drag?: { id: number; start: Point; camera: Camera; moving: boolean }
  constructor() {
    afterNextRender(() => {
      const view = this.view().nativeElement
      const observer = new ResizeObserver(() => {
        if (view.clientWidth && view.clientHeight)
          this.size.set({ width: view.clientWidth, height: view.clientHeight })
      })
      observer.observe(view)
      this.destroy.onDestroy(() => observer.disconnect())
    })
  }
  fit() {
    this.mode.set('fit')
  }
  center() {
    this.mode.set({ x: this.chart().center, y: this.chart().focusY, zoom: 1 })
  }
  move(point: Point) {
    this.mode.set({ ...point, zoom: this.camera().zoom })
  }
  scale(factor: number, offset: Point = { x: 0, y: 0 }) {
    const ratio = fitRatio(this.chart(), this.size())
    const zoom = Math.min(2, Math.max(Math.min(0.25, ratio), this.camera().zoom * factor))
    this.mode.set(zoomAt(this.camera(), zoom, offset))
  }
  wheel(event: WheelEvent) {
    event.preventDefault()
    const rect = this.view().nativeElement.getBoundingClientRect()
    const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 24)
    this.scale(Math.exp(Math.max(-0.35, Math.min(0.35, -delta * 0.0025))), {
      x: event.clientX - rect.left - rect.width / 2,
      y: event.clientY - rect.top - rect.height / 2,
    })
  }
  start(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return
    this.drag = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      camera: this.camera(),
      moving: false,
    }
  }
  pan(event: PointerEvent) {
    const drag = this.drag
    if (!drag || drag.id !== event.pointerId || !event.buttons) return
    const dx = event.clientX - drag.start.x
    const dy = event.clientY - drag.start.y
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 4) return
      this.view().nativeElement.setPointerCapture(event.pointerId)
      drag.moving = true
    }
    const { x, y, zoom } = drag.camera
    this.move({ x: x - dx / zoom, y: y - dy / zoom })
  }
  stop(event: PointerEvent) {
    if (this.drag?.id === event.pointerId) this.drag = undefined
  }
  key(event: KeyboardEvent) {
    const step = 80 / this.camera().zoom
    const directions: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }
    const delta = directions[event.key]
    if (!delta) return
    event.preventDefault()
    this.move({ x: this.camera().x + delta.x, y: this.camera().y + delta.y })
  }
}
