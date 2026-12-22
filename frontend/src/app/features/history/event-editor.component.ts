import type { OnInit } from '@angular/core'
import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import {
  categories,
  vital,
  type LifeEvent,
  type Category,
  type DocumentRef,
} from '../../domain/history'
import { normalize, years, type Person } from '../../domain/person'
import { FamilyStore } from '../../application/family.store'
import { attachment } from '../../infrastructure/documents'

@Component({
  selector: 'event-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './event-editor.component.html',
  styleUrl: './event-editor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventEditorComponent implements OnInit {
  readonly store = inject(FamilyStore)
  readonly person = input.required<Person>()
  readonly original = input<LifeEvent>()
  readonly done = output<void>()
  readonly error = signal('')
  readonly docs = signal<DocumentRef[]>([])
  readonly participants = signal<string[]>([])
  readonly search = signal('')
  readonly years = years
  readonly types = Object.entries(categories)
  readonly vital = vital
  readonly suggestions = computed(() => {
    const term = normalize(this.search().trim())
    if (!term) return []
    return this.store
      .people()
      .filter(
        (p) =>
          !this.participants().includes(p.id) && normalize(p.name + ' ' + p.birth).includes(term),
      )
      .slice(0, 8)
  })
  private files = new Map<string, Blob>()
  private fb = inject(NonNullableFormBuilder)
  readonly form = this.fb.group({
    category: this.fb.control<Category>('memory'),
    date: [''],
    place: [''],
    title: ['', Validators.maxLength(160)],
    story: [''],
  })
  ngOnInit() {
    const event = this.original()
    if (event) this.form.patchValue(event)
    this.docs.set(event?.documents ?? [])
    this.participants.set(event?.personIds ?? [this.person().id])
  }
  add(id: string) {
    this.participants.update((ids) => [...ids, id])
    this.search.set('')
  }
  remove(id: string) {
    this.participants.update((ids) => ids.filter((i) => i !== id))
  }
  attach(input: HTMLInputElement) {
    this.error.set('')
    try {
      for (const file of Array.from(input.files ?? [])) {
        const doc = attachment(file)
        this.files.set(doc.id, file)
        this.docs.update((docs) => [...docs, doc])
      }
    } catch (e) {
      this.error.set((e as Error).message)
    } finally {
      input.value = ''
    }
  }
  detach(id: string) {
    this.files.delete(id)
    this.docs.update((docs) => docs.filter((d) => d.id !== id))
  }
  async submit() {
    if (this.store.busy() || this.form.invalid) return
    const { title, category, date, place, story } = this.form.getRawValue()
    if (!title.trim() && !story.trim() && !date.trim() && !place.trim() && !this.docs().length) {
      this.error.set('Ajoute un titre, une date, un lieu, un récit ou une pièce.')
      return
    }
    try {
      const event: LifeEvent = {
        id: this.original()?.id ?? crypto.randomUUID(),
        title: title.trim() || categories[category],
        category,
        date: date.trim(),
        place: place.trim(),
        story: story.trim(),
        personIds: this.participants(),
        documents: this.docs(),
      }
      await this.store.commit(this.original(), event, this.files)
      this.done.emit()
    } catch (e) {
      this.error.set((e as Error).message)
    }
  }
  async delete() {
    const event = this.original()
    if (
      !event ||
      !confirm(
        'Supprimer cet événement de toutes les fiches concernées et retirer ses documents de la chronologie ?',
      )
    )
      return
    try {
      await this.store.commit(event, null)
      this.done.emit()
    } catch (e) {
      this.error.set((e as Error).message)
    }
  }
}
