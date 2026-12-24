import { compareBirths } from '../../domain/genealogy/birth-order'
import type { ElementRef } from '@angular/core'
import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  signal,
  output,
  viewChild,
} from '@angular/core'
import type { Person } from '../../domain/person'
import type { LifeEvent } from '../../domain/history'
import { FamilyStore } from '../../application/family.store'
import { EventEditorComponent } from '../history/event-editor.component'
import { TimelineComponent } from '../history/timeline.component'

@Component({
  selector: 'person-profile',
  imports: [EventEditorComponent, TimelineComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  readonly store = inject(FamilyStore)
  readonly openTree = output<Person>()
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('info')
  private readonly id = signal('')
  readonly person = computed(() => this.store.index().get(this.id()))
  readonly groups = computed(() => {
    const person = this.person()
    if (!person) return []
    return [
      { title: 'Parents', items: this.store.relatives(person.parents) },
      { title: 'Unions', items: this.store.relatives(person.partners) },
      {
        title: 'Enfants',
        items: this.store
          .people()
          .filter((p) => p.parents.includes(person.id))
          .sort(compareBirths),
      },
    ]
  })
  readonly editor = signal<{ original?: LifeEvent } | null>(null)
  open(person: Person) {
    if (this.store.busy()) return
    this.id.set(person.id)
    this.editor.set(null)
    const dialog = this.dialog().nativeElement
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  close() {
    if (this.store.busy() || (this.editor() && !confirm('Fermer sans enregistrer cet événement ?')))
      return
    this.dialog().nativeElement.close()
    this.editor.set(null)
  }
  edit(original?: LifeEvent) {
    this.editor.set({ original })
    this.dialog().nativeElement.scrollTop = 0
  }
}
