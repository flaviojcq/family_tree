import { Component, computed, signal, inject, output, ChangeDetectionStrategy } from '@angular/core'
import { FamilyStore } from '../../application/family.store'
import { years, normalize, type Person } from '../../domain/person'
import { AppearanceStore } from '../../application/appearance.store'
import { avatarColor, ink } from '../../domain/appearance'
import { nameParts } from '../../domain/person'
import { compareBirths } from '../../domain/genealogy/birth-order'
import { initials } from '../../domain/presentation'
@Component({
  selector: 'aside[peopleDirectory]',
  styleUrl: './directory.component.css',
  templateUrl: './directory.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DirectoryComponent {
  readonly store = inject(FamilyStore)
  readonly warnings = this.store.warnings
  readonly people = this.store.people
  readonly focus = this.store.focus
  readonly local = this.store.local
  readonly showPerson = output<Person>()
  readonly onlyWarnings = signal(false)
  readonly query = signal('')
  readonly initials = initials
  readonly appearance = inject(AppearanceStore)
  readonly sort = signal('name')
  readonly ink = ink
  color(p: Person) {
    return avatarColor(p, this.appearance.options())
  }
  readonly years = years
  matches = computed(() =>
    this.people()
      .filter((p) =>
        this.sort() === 'recent'
          ? this.store.recent().includes(p.id)
          : this.sort() !== 'stars' || this.store.stars().includes(p.id),
      )
      .filter((p) => !this.onlyWarnings() || !this.warnings().size || this.warnings().has(p.id))
      .filter((p) =>
        normalize(p.name + ' ' + p.place + ' ' + years(p)).includes(normalize(this.query().trim())),
      )
      .sort((a, b) => {
        const byName = a.name.localeCompare(b.name, 'fr')
        switch (this.sort()) {
          case 'near': {
            const distance = this.store.kinship().distance
            return (distance.get(a.id) ?? Infinity) - (distance.get(b.id) ?? Infinity) || byName
          }
          case 'birth':
            return compareBirths(a, b) || byName
          case 'surname':
            return nameParts(a).surname.localeCompare(nameParts(b).surname, 'fr') || byName
          case 'recent':
            return this.store.recent().indexOf(a.id) - this.store.recent().indexOf(b.id)
          default:
            return byName
        }
      }),
  )
}
