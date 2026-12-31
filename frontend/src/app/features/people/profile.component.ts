import { JournalImageComponent } from '../history/journal-image.component'
import { years } from '../../domain/person'
import { AppearanceStore } from '../../application/appearance.store'
import { attachment } from '../../infrastructure/documents'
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
  imports: [JournalImageComponent, EventEditorComponent, TimelineComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  readonly path = computed(() => this.store.kinship().path(this.id()))
  readonly years = years
  readonly appearance = inject(AppearanceStore)
  readonly photo = computed(() =>
    this.portrait()?.documents.find((d) => d.type.startsWith('image/')),
  )
  readonly portrait = computed(() =>
    this.store
      .events()
      .find(
        (e) =>
          e.personIds.length === 1 &&
          e.personIds[0] === this.id() &&
          e.title.trim().toLowerCase() === 'portrait' &&
          e.documents.some((d) => d.type.startsWith('image/')),
      ),
  )
  async setPhoto(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file || !file.type.startsWith('image/')) return
    try {
      const doc = attachment(file)
      const previous = this.portrait()
      const event: LifeEvent = previous ?? {
        id: crypto.randomUUID(),
        title: 'Portrait',
        category: 'other',
        date: '',
        story: '',
        place: '',
        personIds: [this.id()],
        documents: [],
      }
      await this.store.commit(
        previous,
        { ...event, documents: [doc, ...event.documents] },
        new Map([[doc.id, file]]),
      )
      this.appearance.change({ photos: true })
    } catch (e) {
      this.photoError.set((e as Error).message)
    }
  }
  readonly photoError = signal('')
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
    this.photoError.set('')
    this.store.visit(person.id)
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
