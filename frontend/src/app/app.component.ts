import { period } from './application/discovery'
import { computed, Injector, DestroyRef } from '@angular/core'
import { AppearanceStore } from './application/appearance.store'
import { Component, ChangeDetectionStrategy, inject, afterNextRender, signal } from '@angular/core'
import { JournalComponent } from './features/history/journal.component'
import { FamilyStore } from './application/family.store'
import { TreeComponent } from './features/tree/tree.component'
import { DirectoryComponent } from './features/people/directory.component'
import { ProfileComponent } from './features/people/profile.component'
@Component({
  selector: 'app-root',
  imports: [DirectoryComponent, TreeComponent, ProfileComponent, JournalComponent],
  templateUrl: './app.component.html',
  host: {
    '[class.contrast]': 'appearance.options().contrast',
    '[class.reduced]': 'appearance.options().reduce',
    '[class.dark]': 'appearance.dark()',
    '(window:beforeunload)': 'protectChanges($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  readonly appearance = inject(AppearanceStore)
  readonly journal = signal(false)
  private readonly compact = globalThis.matchMedia?.('(max-width:800px)')
  readonly directoryOpen = signal(!this.compact?.matches)
  readonly selected = signal('')
  readonly range = computed(() => period(this.store.pending()?.archive.people ?? []))
  readonly candidates = computed(() =>
    [...(this.store.pending()?.archive.people ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name, 'fr'),
    ),
  )
  private readonly injector = inject(Injector)
  search() {
    this.directoryOpen.set(true)
    afterNextRender(() => document.querySelector<HTMLInputElement>('aside input')?.focus(), {
      injector: this.injector,
    })
  }
  readonly store = inject(FamilyStore)
  constructor() {
    const resize = () => this.directoryOpen.set(!this.compact?.matches)
    this.compact?.addEventListener('change', resize)
    inject(DestroyRef).onDestroy(() => this.compact?.removeEventListener('change', resize))
    afterNextRender(() => void this.store.restore())
  }
  protectChanges(event: BeforeUnloadEvent) {
    if (this.store.dirty() || this.store.busy()) {
      event.preventDefault()
      event.returnValue = true
    }
  }
  confirmImport(merge = false) {
    if (
      !merge &&
      this.store.ready() &&
      !confirm(
        'Remplacer tout l’arbre et ses documents ? Pense à exporter tes modifications avant de continuer.',
      )
    )
      return
    void this.store.applyImport(merge, this.selected()).then(() => {
      if (!this.store.pending()) this.journal.set(false)
    })
  }
  load(input: HTMLInputElement) {
    this.selected.set('')
    const file = input.files?.[0]
    input.value = ''
    if (file) void this.store.importFile(file)
  }
}
