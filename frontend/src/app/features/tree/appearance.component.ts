import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  ElementRef,
  viewChild,
} from '@angular/core'
import {
  loadStyles,
  saveStyles,
  parseStyle,
  type NamedStyle,
} from '../../infrastructure/preferences'
import { download } from '../../infrastructure/documents'
import { StylePreviewComponent } from './style-preview.component'
import { original, presets, choices, type Options } from '../../domain/appearance'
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
  imports: [StylePreviewComponent],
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

  readonly choiceKeys = ['frame', 'font', 'dateFormat'] as const
  readonly comfort = [
    { key: 'adaptive', label: 'Adapter les détails au zoom' },
    { key: 'contrast', label: 'Contraste renforcé' },
    { key: 'reduce', label: 'Réduire les animations' },
  ] as const
  changeComfort(key: 'contrast' | 'reduce' | 'adaptive') {
    this.store.change({ [key]: !this.options()[key] })
  }
  changeChoice(key: string, item: string) {
    this.store.change({ [key]: item })
  }
  readonly styles = signal(loadStyles())
  readonly message = signal('')
  readonly presets = keys(presets)
  readonly swatches = palettes
  readonly paintKeys = keys(palettes)
  readonly choices = choices

  private before = original
  togglePanel() {
    if (this.open()) {
      this.close()
      return
    }
    this.before = this.options()
    this.message.set('')
    this.open.set(true)
    this.host.nativeElement.querySelector('.scroll')?.scrollTo(0, 0)
  }
  cancel() {
    this.store.change(this.before)
    this.close()
  }
  apply(style: Partial<Options>) {
    this.store.change({ ...original, ...style, remember: this.options().remember })
  }
  preset(name: string) {
    this.apply(presets[name])
  }
  save(input: HTMLInputElement) {
    const name = input.value.trim()
    if (!name) return this.message.set('Donne un nom à ton style.')
    if (this.styles().some((item) => item.name === name) && !confirm('Remplacer ce style ?')) return
    this.persist([
      { name, options: this.options() },
      ...this.styles().filter((item) => item.name !== name),
    ])
    input.value = ''
  }
  remove(name: string) {
    if (confirm('Supprimer ce style enregistré ?'))
      this.persist(this.styles().filter((s) => s.name !== name))
  }
  private persist(list: NamedStyle[]) {
    try {
      saveStyles(list)
      this.styles.set(list)
      this.message.set('Liste enregistrée sur cet appareil.')
    } catch {
      this.message.set('Stockage indisponible. Exporte ton style.')
    }
  }
  exportStyle() {
    download(
      new Blob(
        [JSON.stringify({ racinesStyle: 1, options: { ...this.options(), remember: false } })],
        { type: 'application/json' },
      ),
      'style-racines.json',
    )
  }
  async importStyle(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      if (file.size > 50000) throw Error()
      const data = JSON.parse(await file.text())
      const style = data.racinesStyle === 1 && parseStyle(data.options)
      if (!style) throw Error()
      this.apply(style)
      this.message.set('Style importé. Donne-lui un nom pour le conserver.')
    } catch {
      this.message.set('Choisis un fichier de style exporté par Racines.')
    }
  }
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
