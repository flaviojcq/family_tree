import type { ElementRef } from '@angular/core'
import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  signal,
  output,
  afterNextRender,
  viewChild,
  DestroyRef,
  effect,
} from '@angular/core'
import { closeFamily } from '../../domain/genealogy/close-family'
import { familyLinks, lineagePath } from '../../domain/genealogy/links'
import {
  cardWidth,
  halfHeight,
  cardScale,
  sideWidth,
  sideHeight,
} from '../../domain/genealogy/geometry'
import { ancestry } from '../../domain/genealogy/ancestry'
import { years, nameParts, type Person } from '../../domain/person'
import { initials, color } from '../../domain/presentation'
import { FamilyStore } from '../../application/family.store'
@Component({
  selector: 'section[familyTree]',
  styleUrl: './tree.component.css',
  templateUrl: './tree.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreeComponent {
  private readonly store = inject(FamilyStore)
  readonly warnings = this.store.warnings
  readonly people = this.store.people
  readonly focus = this.store.focus
  readonly index = this.store.index
  readonly showPerson = output<Person>()
  readonly initials = initials
  readonly color = color
  readonly viewport = viewChild.required<ElementRef<HTMLElement>>('view')
  private readonly destroy = inject(DestroyRef)
  constructor() {
    afterNextRender(() => {
      const view = this.viewport().nativeElement
      const observer = new ResizeObserver(() => {
        if (view.clientWidth) this.frame(view)
      })
      observer.observe(view)
      this.destroy.onDestroy(() => observer.disconnect())
    })
    effect(() => {
      this.focus()
      const element = this.viewport().nativeElement
      requestAnimationFrame(() => this.frame(element))
    })
  }
  inspect(p: Person) {
    this.hover.set(null)
    this.showPerson.emit(p)
  }
  openTree(p: Person) {
    this.limit.set(0)
    if (!p.parents.length && this.mode() !== 'cousins') this.mode.set('family')
    else if (this.mode() === 'family') this.mode.set('ancestors')
    this.store.focusId.set(p.id)
    this.frame(this.viewport().nativeElement)
  }
  hover = signal<string | null>(null)
  highlighted = computed(() => {
    const id = this.hover()
    const seen = new Set<string>()
    const visit = (key: string) => {
      if (seen.has(key)) return
      seen.add(key)
      this.index().get(key)?.parents.forEach(visit)
    }
    if (id) visit(id)
    return seen
  })
  readonly cardScale = cardScale
  readonly cardWidth = cardWidth
  readonly cardHeight = 2 * halfHeight
  readonly sideWidth = sideWidth
  readonly sideHeight = sideHeight
  links = computed(() =>
    familyLinks(this.chart().nodes, this.focus()).map((link) => ({
      ...link,
      outline: [link.trunk, ...link.arms.map((a) => a.d)].join(' '),
    })),
  )
  readonly visibleLinks = computed(() => {
    const links = this.links()
    if (!this.hover()) return links
    const ids = this.highlighted()
    const active = links.flatMap((link) => {
      const outline = lineagePath(link, ids)
      return outline ? [{ ...link, outline }] : []
    })
    return [...links, ...active]
  })
  zoom = signal(1)
  mode = signal<'family' | 'ancestors' | 'cousins'>('family')
  limit = signal(0)
  cousinDepth = signal(0)
  setCousinDepth(value: string, view: HTMLElement) {
    this.cousinDepth.set(Number(value))
    this.frame(view)
  }
  generations = computed(() => Array.from({ length: this.chart().available }, (_, i) => i + 1))
  setLimit(value: string, view: HTMLElement) {
    this.limit.set(Number(value))
    this.frame(view)
  }
  years = years
  names = computed(() => new Map(this.people().map((p) => [p.id, nameParts(p)])))
  relatives = (ids: string[]) => ids.map((id) => this.index().get(id)!)
  children = computed(() => this.people().filter((p) => p.parents.includes(this.focus().id)))
  chart = computed(() => {
    if (this.mode() !== 'family')
      return ancestry(
        this.people(),
        this.focus(),
        this.mode() === 'cousins',
        this.limit(),
        this.cousinDepth(),
      )
    return closeFamily(this.focus(), this.children(), this.relatives)
  })
  change(mode: 'family' | 'ancestors' | 'cousins', view: HTMLElement) {
    this.mode.set(mode)
    this.frame(view)
  }
  center(view: HTMLElement, z = 1) {
    this.zoom.set(z)
    requestAnimationFrame(() => {
      view.scrollLeft = this.chart().center * this.zoom() - view.clientWidth / 2
      view.scrollTop = this.chart().focusY * this.zoom() - view.clientHeight / 2
    })
  }
  ratio(view: HTMLElement) {
    return Math.min(
      1,
      Math.max(1, view.clientWidth - 18) / this.chart().width,
      Math.max(1, view.clientHeight - 18) / this.chart().height,
    )
  }
  frame(view: HTMLElement) {
    this.center(view, Math.max(0.65, this.ratio(view)))
  }
  fit(view: HTMLElement) {
    this.zoom.set(this.ratio(view))
  }
  scale(direction: number, view: HTMLElement, event?: WheelEvent) {
    if (event) {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
    }
    const { width, height } = this.chart()
    const rect = view.getBoundingClientRect()
    const x = event ? event.clientX - rect.left : view.clientWidth / 2
    const y = event ? event.clientY - rect.top : view.clientHeight / 2
    const old = this.zoom()
    const cx = (view.scrollLeft + x - Math.max(0, view.clientWidth - width * old) / 2) / old
    const cy = (view.scrollTop + y - Math.max(0, view.clientHeight - height * old) / 2) / old
    const z = Math.min(
      2,
      Math.max(Math.min(0.35, this.ratio(view)), old * (direction > 0 ? 1.3 : 1 / 1.3)),
    )
    this.zoom.set(z)
    requestAnimationFrame(() => {
      view.scrollLeft = cx * z - x
      view.scrollTop = cy * z - y
    })
  }
  drag(event: PointerEvent, view: HTMLElement) {
    if (
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      (event.target as Element).closest('button')
    )
      return
    view.setPointerCapture(event.pointerId)
    const x = view.scrollLeft + event.clientX,
      y = view.scrollTop + event.clientY
    view.onpointermove = (e) => {
      view.scrollLeft = x - e.clientX
      view.scrollTop = y - e.clientY
    }
    view.onlostpointercapture = () => {
      view.onpointermove = null
    }
  }
}
