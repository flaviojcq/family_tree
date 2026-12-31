import { JournalImageComponent } from './journal-image.component'
import { Component, ChangeDetectionStrategy, computed, inject, output, signal } from '@angular/core'
import { FamilyStore } from '../../application/family.store'
import { normalize, type Person } from '../../domain/person'
import { categories, dateKey } from '../../domain/history'
import { DocumentButtonComponent } from './document-button.component'

@Component({
  imports: [DocumentButtonComponent, JournalImageComponent],
  selector: 'family-journal',
  templateUrl: './journal.component.html',
  styleUrl: './journal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JournalComponent {
  readonly store = inject(FamilyStore)
  readonly showPerson = output<Person>()
  readonly categories = categories
  readonly types = Object.entries(categories)
  readonly query = signal('')
  readonly type = signal('')
  readonly view = signal('Chronologie')
  readonly count = signal(30)

  private readonly entries = computed(() =>
    this.store
      .events()
      .map((event) => {
        const people = this.store.relatives(event.personIds)
        const terms = normalize(
          [
            event.title,
            event.place,
            event.date,
            event.story,
            ...people.map((p) => p.name),
            ...event.documents.map((d) => d.name),
          ].join(' '),
        )
        const year = event.date.match(/\d{4}/)?.[0]
        return {
          event,
          people,
          terms,
          key: dateKey(event.date),
          decade: year ? year.slice(0, 3) + '0' : '',
          image: event.documents.find((d) => d.type.startsWith('image/')),
        }
      })
      .sort((a, b) => a.key - b.key),
  )
  readonly results = computed(() => {
    const term = normalize(this.query().trim())
    const type = this.type()
    return this.entries().filter(
      (row) =>
        (this.view() !== 'Album' || !!row.image) &&
        (!type || type === row.event.category) &&
        row.terms.includes(term),
    )
  })
}
