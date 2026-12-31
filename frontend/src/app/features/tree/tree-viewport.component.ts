import type { Options } from '../../domain/appearance'
import { Pinch } from './pinch'
import type { Visit } from './trail'
import { type TimeAxis, yearTicks } from './tree-navigation'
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
  readonly settings = input.required<Options>()
  readonly detail = computed(() => {
    const zoom = this.camera().zoom * this.factor()
    return !this.settings().adaptive || zoom >= 0.48
      ? 'all'
      : zoom >= 0.31
        ? 'names'
        : zoom >= 0.16
          ? 'initials'
          : 'blocks'
  })
  readonly factor = input(1)
  readonly hoveredYear = input<number | null>()
  readonly axis = input<TimeAxis>()
  readonly ticks = computed(() => {
    const axis = this.axis()
    return axis
      ? yearTicks(axis, this.camera(), this.size().height, this.hoveredYear(), this.settings().step)
      : []
  })
  readonly chart = input.required<TreeChart>()
  readonly links = input.required<{ outline: string }[]>()
  private readonly view = viewChild.required<ElementRef<HTMLElement>>('view')
  private readonly tools = viewChild.required<ElementRef<HTMLElement>>('tools')
  private readonly top = viewChild.required<ElementRef<HTMLElement>>('top')
  private readonly topInset = signal(0)
  private readonly inset = signal(0)
  private readonly usable = computed(() => ({
    ...this.size(),
    height: Math.max(1, this.size().height - this.inset() - this.topInset()),
  }))
  private readonly destroy = inject(DestroyRef)
  private readonly size = signal({ width: 1, height: 1 })
  private readonly mode = linkedSignal<
    { chart: TreeChart; factor: number },
    'auto' | 'fit' | Camera
  >({
    source: () => ({ chart: this.chart(), factor: this.factor() }),
    computation: ({ factor }, previous) => {
      if (!previous || previous.source.factor === factor || typeof previous.value === 'string')
        return 'auto'
      const ratio = factor / previous.source.factor
      const { x, y, zoom } = previous.value
      return { x: x * ratio, y: y * ratio, zoom }
    },
  })
  readonly camera = computed<Camera>(() => {
    const state = this.mode()
    if (typeof state !== 'string') return state
    const chart = this.chart()
    const ratio = fitRatio(chart, this.usable())
    const offset = (this.inset() - this.topInset()) / 2
    if (state === 'fit')
      return { x: chart.width / 2, y: chart.height / 2 + offset / ratio, zoom: ratio }
    const zoom = Math.max(
      0.65,
      fitRatio(
        { width: chart.width / this.factor(), height: chart.height / this.factor() },
        this.usable(),
      ),
    )
    return {
      x: chart.width * zoom <= this.size().width ? chart.width / 2 : chart.center,
      y:
        chart.height * zoom <= this.usable().height
          ? chart.height / 2 + offset / zoom
          : chart.focusY + offset / zoom,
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
      const tools = this.tools().nativeElement
      const top = this.top().nativeElement
      const observer = new ResizeObserver(() => {
        if (!view.clientWidth || !view.clientHeight) return
        this.size.set({ width: view.clientWidth, height: view.clientHeight })
        this.topInset.set(top.offsetHeight)
        this.inset.set(view.clientHeight - tools.offsetTop)
      })
      observer.observe(view)
      observer.observe(top)
      observer.observe(tools)
      this.destroy.onDestroy(() => observer.disconnect())
    })
  }
  private readonly map = viewChild.required(TreeMinimapComponent)
  toggleMap() {
    this.map().toggle()
  }
  auto() {
    this.mode.set('auto')
  }
  restore(v: Visit) {
    const ratio = this.factor() / v.factor
    this.mode.set({ ...v.camera, x: v.camera.x * ratio, y: v.camera.y * ratio })
  }
  fit() {
    this.mode.set('fit')
  }
  center() {
    this.mode.set({ x: this.chart().center, y: this.chart().focusY, zoom: 1 })
  }
  locate(point: Point) {
    const zoom = Math.max(0.85, this.camera().zoom)
    this.mode.set({ x: point.x, y: point.y + (this.inset() - this.topInset()) / (2 * zoom), zoom })
  }
  move(point: Point) {
    this.mode.set({ ...point, zoom: this.camera().zoom })
  }
  scale(factor: number, offset: Point = { x: 0, y: 0 }) {
    const ratio = fitRatio(this.chart(), this.usable())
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
  private readonly pinch = new Pinch()
  start(event: PointerEvent) {
    if (this.pinch.start(event)) {
      this.drag = undefined
      return
    }
    if (event.button !== 0 || !event.isPrimary) return
    this.drag = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      camera: this.camera(),
      moving: false,
    }
  }
  pan(event: PointerEvent) {
    const change = this.pinch.move(event)
    if (change) {
      const { before, after, ratio } = change
      const r = this.view().nativeElement.getBoundingClientRect()
      this.scale(ratio, { x: before.x - r.left - r.width / 2, y: before.y - r.top - r.height / 2 })
      const { x, y, zoom } = this.camera()
      this.move({ x: x + (before.x - after.x) / zoom, y: y + (before.y - after.y) / zoom })
      return
    }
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
    this.pinch.stop(event)
    if (this.drag?.id === event.pointerId) this.drag = undefined
  }
  key(event: KeyboardEvent) {
    if (event.altKey) return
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
