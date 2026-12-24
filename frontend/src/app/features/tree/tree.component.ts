import { birthYear, timelineLayout, timelineLinks } from '../../domain/genealogy/timeline'
import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  signal,
  output,
  viewChild,
} from '@angular/core'
import type { ElementRef } from '@angular/core'
import { closeFamily } from '../../domain/genealogy/close-family'
import { familyLinks, lineagePath } from '../../domain/genealogy/links'
import {
  cardWidth,
  halfHeight,
  cardScale,
  sideWidth,
  sideHeight,
} from '../../domain/genealogy/geometry'
import { groupOccurrences } from '../../domain/genealogy/occurrences'
import type { TreeOccurrence } from '../../domain/genealogy/occurrences'
import { ancestry } from '../../domain/genealogy/ancestry'
import { years, nameParts, type Person } from '../../domain/person'
import { initials, color } from '../../domain/presentation'
import { FamilyStore } from '../../application/family.store'
import { TreeViewportComponent } from './tree-viewport.component'
@Component({
  imports: [TreeViewportComponent],
  host: {
    '(document:pointerdown)': 'dismissFilters($event)',
    '(document:focusin)': 'dismissFilters($event)',
  },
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
  readonly expanded = signal(true)
  readonly copies = signal<string | null>(null)
  readonly groups = computed(() => groupOccurrences(this.chart().nodes))
  private readonly viewport = viewChild.required(TreeViewportComponent)
  private readonly occurrences = computed(() => new Map(this.chart().nodes.map((n) => [n.key, n])))
  nextOccurrence(node: TreeOccurrence) {
    const group = this.groups().get(node.person.id)!
    const next = group[(group.indexOf(node) + 1) % group.length]
    this.hover.set(null)
    this.copies.set(null)
    this.viewport().locate(next)
  }
  resetFilters() {
    this.limit.set(0)
    this.cousinDepth.set(0)
    this.expanded.set(true)
  }
  readonly showPerson = output<Person>()
  readonly initials = initials
  readonly color = color
  inspect(p: Person) {
    this.hover.set(null)
    this.showPerson.emit(p)
  }
  openTree(p: Person) {
    this.limit.set(0)
    if (!p.parents.length && this.mode() !== 'cousins') this.mode.set('family')
    else if (this.mode() === 'family') this.mode.set('ancestors')
    this.store.focusId.set(p.id)
  }
  hover = signal<string | null>(null)
  highlighted = computed(() => {
    const id = this.hover()
    const seen = new Set<string>()
    const visit = (key: string) => {
      if (seen.has(key)) return
      seen.add(key)
      this.occurrences().get(key)?.parentKeys.forEach(visit)
    }
    if (id) visit(id)
    return seen
  })
  readonly cardScale = cardScale
  readonly cardWidth = cardWidth
  readonly cardHeight = 2 * halfHeight
  readonly sideWidth = sideWidth
  readonly sideHeight = sideHeight
  readonly timeline = signal(false)
  readonly hoveredYear = computed(() => {
    const node = this.occurrences().get(this.hover() ?? '')
    return node ? birthYear(node) : null
  })
  readonly birthYear = birthYear
  readonly projection = computed(() =>
    this.timeline()
      ? timelineLayout(
          this.base().nodes,
          this.base().width,
          this.focus().id,
          new Date().getFullYear(),
          this.people(),
        )
      : null,
  )
  readonly chart = computed(() => ({ ...this.base(), ...this.projection() }))
  private readonly families = computed(() => familyLinks(this.base().nodes, this.focus()))
  links = computed(() =>
    (this.timeline() ? timelineLinks(this.chart().nodes, this.families()) : this.families()).map(
      (link) => ({
        ...link,
        outline: [link.trunk, ...link.arms.map((a) => a.d)].join(' '),
      }),
    ),
  )
  readonly visibleLinks = computed(() => {
    const links = this.links()
    if (!this.hover()) return links
    const ids = this.highlighted()
    const active = links.flatMap((link) => {
      const outline = lineagePath(link, ids)
      return outline ? [{ ...link, outline, color: '#167454' }] : []
    })
    return [...links, ...active]
  })
  mode = signal<'family' | 'ancestors' | 'cousins'>('family')
  limit = signal(0)
  cousinDepth = signal(0)
  readonly activeFilters = computed(
    () =>
      Number(!this.expanded()) +
      Number(!!this.limit()) +
      Number(this.mode() === 'cousins' && !!this.cousinDepth()),
  )
  private readonly filters = viewChild<ElementRef<HTMLDetailsElement>>('filters')
  dismissFilters(event: Event) {
    const panel = this.filters()?.nativeElement
    if (panel?.open && !panel.contains(event.target as Node)) panel.open = false
  }
  closeFilters(panel: HTMLDetailsElement) {
    panel.open = false
    panel.querySelector('summary')?.focus()
  }
  generations = computed(() => Array.from({ length: this.chart().available }, (_, i) => i + 1))
  years = years
  names = computed(() => new Map(this.people().map((p) => [p.id, nameParts(p)])))
  relatives = (ids: string[]) => ids.map((id) => this.index().get(id)!)
  children = computed(() => this.people().filter((p) => p.parents.includes(this.focus().id)))
  private readonly base = computed(() => {
    if (this.mode() !== 'family')
      return ancestry(
        this.people(),
        this.focus(),
        this.mode() === 'cousins',
        this.limit(),
        this.cousinDepth(),
        this.expanded(),
      )
    return closeFamily(this.focus(), this.children(), this.relatives)
  })
}
