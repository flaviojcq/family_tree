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
  host: { '[class.dark]': 'appearance.dark()', '(window:beforeunload)': 'protectChanges($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  readonly appearance = inject(AppearanceStore)
  readonly journal = signal(false)
  readonly directoryOpen = signal(true)
  readonly store = inject(FamilyStore)
  constructor() {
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
    void this.store.applyImport(merge)
  }
  load(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (file) void this.store.importFile(file)
  }
}
