import { Component, computed, signal, inject, output, ChangeDetectionStrategy } from '@angular/core'
import { FamilyStore } from '../../application/family.store'
import { years, normalize, type Person } from '../../domain/person'
import { initials, color } from '../../domain/presentation'
@Component({
  selector: 'aside[peopleDirectory]',
  styleUrl: './directory.component.css',
  templateUrl: './directory.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DirectoryComponent {
  private store = inject(FamilyStore)
  readonly warnings = this.store.warnings
  readonly people = this.store.people
  readonly focus = this.store.focus
  readonly local = this.store.local
  readonly showPerson = output<Person>()
  readonly onlyWarnings = signal(false)
  readonly query = signal('')
  readonly initials = initials
  readonly color = color
  readonly years = years
  matches = computed(() =>
    this.people()
      .filter((p) => !this.onlyWarnings() || !this.warnings().size || this.warnings().has(p.id))
      .filter((p) =>
        normalize(p.name + ' ' + p.place + ' ' + years(p)).includes(normalize(this.query().trim())),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  )
}
