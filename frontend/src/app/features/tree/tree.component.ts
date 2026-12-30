import { spaceColumns } from '../../domain/genealogy/square-spacing'
import { squareLinks } from '../../domain/genealogy/square-links'
import { AppearanceComponent } from './appearance.component'
import { AppearanceStore } from '../../application/appearance.store'
import { accent, avatarColor, ink } from '../../domain/appearance'
import { portraits } from './portraits'
import { sizeChart } from './tree-navigation'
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
import { hiddenRelatives, type HiddenRelatives } from '../../domain/genealogy/hidden-relatives'
import { closeFamily } from '../../domain/genealogy/close-family'
import { familyLinks, lineagePath } from '../../domain/genealogy/links'
import {
  cardWidth,
  halfHeight,
  nodeScale,
  sideWidth,
  sideHeight,
} from '../../domain/genealogy/geometry'
import { groupOccurrences } from '../../domain/genealogy/occurrences'
import type { TreeOccurrence } from '../../domain/genealogy/occurrences'
import { ancestry } from '../../domain/genealogy/ancestry'
import { years, nameParts, type Person } from '../../domain/person'
import { initials } from '../../domain/presentation'
import { FamilyStore } from '../../application/family.store'
import { TreeViewportComponent } from './tree-viewport.component'
@Component({
  imports: [TreeViewportComponent, AppearanceComponent],
  host: {
    '[attr.data-background]': 'style().background',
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
  readonly branches = computed(() => hiddenRelatives(this.people(), this.groups()))
  explore(person: Person, branch: HiddenRelatives) {
    this.hover.set(null)
    this.copies.set(null)
    if (!branch.ancestorsOnly) this.mode.set('cousins')
    this.openTree(person)
  }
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
  readonly nodeScale = nodeScale
  readonly appearance = inject(AppearanceStore)
  readonly style = this.appearance.options
  readonly factor = this.appearance.factor
  readonly photos = portraits(
    this.store,
    computed(() => this.style().photos),
    this.groups,
  )
  readonly accent = accent
  readonly avatarColor = avatarColor
  readonly ink = ink
  readonly axis = computed(() => {
    const axis = this.projection()?.axis
    return axis ? { ...axis, factor: this.factor() } : undefined
  })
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
  private readonly layout = computed(() =>
    sizeChart({ ...this.base(), ...this.projection() }, this.factor()),
  )
  readonly linkStyle = computed(() => this.style().link)
  private readonly families = computed(() => {
    const links = familyLinks(
      this.timeline() ? this.base().nodes : this.layout().nodes,
      this.focus(),
      this.timeline() ? 'curved' : this.linkStyle(),
    )
    return this.timeline() ? timelineLinks(this.layout().nodes, links, this.linkStyle()) : links
  })
  readonly chart = computed(() => {
    const chart = this.layout()
    return this.linkStyle() === 'square'
      ? spaceColumns(chart, this.families(), this.focus().id)
      : chart
  })
  links = computed(() => {
    const chart = this.chart()
    const links =
      chart === this.layout()
        ? this.families()
        : squareLinks(chart.nodes, this.families(), this.timeline())
    return links.map((link) => ({
      ...link,
      outline: [link.trunk, ...link.arms.map((a) => a.d)].join(' '),
    }))
  })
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
