import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  ElementRef,
  viewChild,
} from '@angular/core'
import { AppearanceStore } from '../../application/appearance.store'
import {
  markers,
  fields,
  palettes,
  pair,
  sizes,
  backgrounds,
  themes,
} from '../../domain/appearance'

function keys<T extends object>(record: T) {
  return Object.keys(record) as (keyof T)[]
}

@Component({
  selector: 'tree-appearance',
  templateUrl: './appearance.component.html',
  styleUrl: './appearance.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'dismiss($event)',
    '(document:focusin)': 'dismiss($event)',
    '(keydown.escape)': 'close()',
  },
})
export class AppearanceComponent {
  readonly store = inject(AppearanceStore)
  readonly options = this.store.options
  readonly open = signal(false)
  readonly fields = fields
  readonly markers = markers
  readonly info = keys(fields)
  readonly distinctions = keys(markers)
  readonly palettes = [...keys(palettes), 'Personnalisée'] as const
  readonly sizes = keys(sizes)
  readonly themes = themes
  readonly backgrounds = backgrounds
  readonly pair = pair
  private readonly host = inject(ElementRef<HTMLElement>)
  private readonly brush = viewChild.required<ElementRef<HTMLButtonElement>>('brush')
  dismiss(event: Event) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false)
  }
  close() {
    this.open.set(false)
    this.brush().nativeElement.focus()
  }
  toggle(key: keyof typeof markers | keyof typeof fields) {
    this.store.change({ [key]: !this.options()[key] })
  }
  selectPalette(index: number) {
    const s = this.options()
    this.store.change({ palette: this.palettes[index], colors: s.colors || !s.stripe })
  }
}
