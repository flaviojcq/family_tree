import { Component, ChangeDetectionStrategy, computed, inject, input, output } from '@angular/core'
import { FamilyStore } from '../../application/family.store'
import { timeline, categories, type LifeEvent } from '../../domain/history'
import { DocumentButtonComponent } from './document-button.component'
import type { Person } from '../../domain/person'

@Component({
  imports: [DocumentButtonComponent],
  selector: 'life-timeline',
  templateUrl: './timeline.component.html',
  styleUrl: './timeline.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimelineComponent {
  readonly person = input.required<Person>()
  readonly edit = output<LifeEvent>()
  readonly inspect = output<Person>()
  readonly store = inject(FamilyStore)
  readonly events = computed(() => timeline(this.store.events(), this.person().id))
  readonly categories = categories
}
