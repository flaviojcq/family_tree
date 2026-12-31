import { Trail, type Visit } from './trail'
import { treeShortcut } from './tree-shortcut'
import { spaceColumns } from '../../domain/genealogy/square-spacing'
import { squareLinks } from '../../domain/genealogy/square-links'
import { AppearanceComponent } from './appearance.component'
import { AppearanceStore } from '../../application/appearance.store'
import { fonts, displayedDates, pair, accent, avatarColor, ink } from '../../domain/appearance'
import { portraits } from './portraits'
import { sizeChart } from './tree-navigation'
import {
  yearSpacing,
  birthYear,
  timelineLayout,
  timelineLinks,
} from '../../domain/genealogy/timeline'
import {
  linkedSignal,
  afterNextRender,
  Injector,
  ElementRef,
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  signal,
  output,
  viewChild,
} from '@angular/core'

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
    '(document:keydown)': 'shortcut($event)',
    '[class.immersive]': 'immersive()',
    '[style.--canvas]': 'style().paper || null',
    '[style.--spacing.px]': 'style().pattern',
    '[style.--font]': 'fonts[style().font]',
    '[style.--text]': 'style().text',
    '[attr.data-frame]': 'style().frame',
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
  readonly store = inject(FamilyStore)
  private readonly injector = inject(Injector)
  readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  readonly appearancePanel = viewChild.required(AppearanceComponent)
  shortcut(e: KeyboardEvent) {
    if (this.host.nativeElement.hidden) return
    const key = treeShortcut(e)
    if (!key) return
    const actions: Record<string, () => void> = {
      back: () => this.go(true),
      forward: () => this.go(false),
      '?': () => this.showGuide(),
      f: () => {
        this.immersive.set(false)
        this.requestSearch.emit()
      },
      p: () => {
        this.immersive.set(false)
        this.appearancePanel().togglePanel()
      },
      m: () => this.viewport().toggleMap(),
      '+': () => this.viewport().scale(1.3),
      '-': () => this.viewport().scale(1 / 1.3),
      escape: () => this.immersive.set(false),
      ' ': () => this.viewport().center(),
    }
    if (!Object.hasOwn(actions, key)) return
    e.preventDefault()
    actions[key]()
  }
  readonly warnings = this.store.warnings
  readonly people = this.store.people
  readonly focus = this.store.focus
  readonly index = this.store.index
  readonly expanded = linkedSignal(() => {
    this.store.session()
    return true
  })
  readonly copies = signal<string | null>(null)
  readonly groups = computed(() => groupOccurrences(this.chart().nodes))
  private readonly viewport = viewChild.required(TreeViewportComponent)
  private readonly occurrences = computed(() => new Map(this.chart().nodes.map((n) => [n.key, n])))
  readonly branches = computed(() => hiddenRelatives(this.people(), this.groups()))
  readonly requestSearch = output<void>()
  readonly trail = linkedSignal({ source: this.store.session, computation: () => new Trail() })
  readonly guideVisible = signal(false)
  showGuide() {
    this.guideVisible.set(true)
    this.help().nativeElement.showModal()
  }
  readonly help = viewChild.required<ElementRef<HTMLDialogElement>>('guide')
  readonly immersive = signal(false)
  private snapshot(): Visit {
    return {
      id: this.focus().id,
      mode: this.mode(),
      timeline: this.timeline(),
      expanded: this.expanded(),
      depth: this.cousinDepth(),
      limit: this.limit(),
      factor: this.factor(),
      camera: this.viewport().camera(),
    }
  }
  go(reverse: boolean) {
    const v = this.trail().step(this.snapshot(), reverse)
    if (!v) return
    this.hover.set(null)
    this.copies.set(null)
    this.store.focusId.set(v.id)
    this.mode.set(v.mode)
    this.timeline.set(v.timeline)
    this.expanded.set(v.expanded)
    this.cousinDepth.set(v.depth)
    this.limit.set(v.limit)
    afterNextRender(() => this.viewport().restore(v), { injector: this.injector })
  }
  home() {
    this.trail().record(this.snapshot())
    this.store.focusId.set(this.store.home().id)
    this.mode.set('family')
    this.timeline.set(false)
    this.resetFilters()
    this.hover.set(null)
    this.viewport().auto()
  }
  explore(person: Person, branch: HiddenRelatives) {
    this.hover.set(null)
    this.copies.set(null)
    this.openTree(person, !branch.ancestorsOnly)
  }
  reveal(event: FocusEvent, n: TreeOccurrence) {
    const el = event.target as HTMLElement
    if (!el.matches(':focus-visible')) return
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    if (!top || !el.contains(top)) this.viewport().locate(n)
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
  openTree(p: Person, cousins = false) {
    this.trail().record(this.snapshot())
    this.store.visit(p.id)
    this.resetFilters()
    if (cousins) this.mode.set('cousins')
    if (!p.parents.length && this.mode() !== 'cousins') this.mode.set('family')
    else if (this.mode() === 'family') this.mode.set('ancestors')
    this.store.focusId.set(p.id)
  }
  hover = signal<string | null>(null)
  readonly highlighted = computed(() => {
    const id = this.hover()
    const seen = new Set<string>()
    if (!id) return seen
    seen.add(id)
    const choice = this.style().highlight
    if (choice === 'Parents')
      this.occurrences()
        .get(id)
        ?.parentKeys.forEach((k) => seen.add(k))
    if (choice === 'Ascendants' || choice === 'Lignée directe')
      this.walk(id, seen, (key) => this.occurrences().get(key)?.parentKeys)
    if (choice === 'Descendants' || choice === 'Lignée directe')
      this.walk(id, seen, (key) => this.childKeys().get(key))
    return seen
  })
  private readonly childrenByParent = computed(() => {
    const map = new Map<string, string[]>()
    for (const p of this.people())
      for (const id of p.parents) {
        if (!map.has(id)) map.set(id, [])
        map.get(id)!.push(p.id)
      }
    return map
  })
  branchInfo(p: Person) {
    const missing = (ids: string[]) => ids.filter((id) => !this.groups().has(id)).length
    return (
      'Parents · ' +
      missing(p.parents) +
      ' | Partenaires · ' +
      missing(p.partners) +
      ' | Enfants · ' +
      missing(this.childrenByParent().get(p.id) ?? [])
    )
  }
  private readonly childKeys = computed(() => {
    const children = new Map<string, string[]>()
    for (const n of this.chart().nodes)
      for (const parent of n.parentKeys) {
        if (!children.has(parent)) children.set(parent, [])
        children.get(parent)!.push(n.key)
      }
    return children
  })
  private walk(
    start: string,
    seen: Set<string>,
    next: (key: string) => readonly string[] | undefined,
  ) {
    const queue = [start]
    for (const id of queue)
      for (const key of next(id) ?? []) {
        if (!seen.has(key)) {
          seen.add(key)
          queue.push(key)
        }
      }
  }
  readonly nodeScale = nodeScale
  readonly appearance = inject(AppearanceStore)
  readonly style = this.appearance.options
  readonly factor = this.appearance.factor
  readonly photos = portraits(
    this.store,
    computed(() => this.style().photos),
    this.groups,
  )
  readonly fonts = fonts
  readonly displayedDates = displayedDates
  readonly pair = pair
  readonly accent = accent
  readonly avatarColor = avatarColor
  readonly ink = ink
  jump(year: number) {
    const axis = this.axis()
    if (!axis || year < 1 || year > axis.today) return
    this.viewport().locate({
      x: this.viewport().camera().x,
      y: (100 + (year - axis.first) * yearSpacing * this.spacingY()) * this.factor(),
    })
  }
  readonly axis = computed(() => {
    const axis = this.projection()?.axis
    return axis ? { ...axis, factor: this.factor() } : undefined
  })
  readonly cardWidth = cardWidth
  readonly cardHeight = 2 * halfHeight
  readonly sideWidth = sideWidth
  readonly sideHeight = sideHeight
  readonly timeline = linkedSignal(() => {
    this.store.session()
    return false
  })
  readonly hoveredYear = computed(() => {
    const node = this.occurrences().get(this.hover() ?? '')
    return node ? birthYear(node) : null
  })
  readonly lifespan = computed(() => {
    if (!this.timeline() || !this.style().lifeSpan) return null
    const node = this.occurrences().get(this.hover() ?? '')
    if (!node) return null
    const from = birthYear(node)
    const to = Number(node.person.death.match(/\d{4}/)?.[0])
    if (!from || to <= from || to > new Date().getFullYear()) return null
    return {
      x: node.x,
      y: node.y,
      end: node.y + (to - from) * yearSpacing * this.spacingY() * this.factor(),
      from,
      to,
    }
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
          this.spacingY(),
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
  mode = linkedSignal<Visit['mode']>(() => {
    this.store.session()
    return 'family'
  })
  limit = linkedSignal(() => {
    this.store.session()
    return 0
  })
  cousinDepth = linkedSignal(() => {
    this.store.session()
    return 0
  })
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
  private readonly spacingX = computed(() => this.style().spaceX)
  private readonly spacingY = computed(() => this.style().spaceY)
  private readonly base = computed(() => {
    const chart = this.unspaced()
    const x = this.spacingX()
    const y = this.spacingY()
    if (x === 1 && y === 1) return chart
    return {
      ...chart,
      center: chart.center * x,
      focusY: chart.focusY * y,
      width: chart.width * x,
      height: chart.height * y,
      nodes: chart.nodes.map((n) => ({ ...n, x: n.x * x, y: n.y * y })),
    }
  })
  private readonly unspaced = computed(() => {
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
