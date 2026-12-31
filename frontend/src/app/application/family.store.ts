import { familyPaths } from '../domain/genealogy/kinship'
import { example } from './discovery'
import { computed, inject, Injectable, signal } from '@angular/core'
import { reviewEvidence } from '../domain/evidence'
import { planImport, enrich, summary } from './import-plan'
import { loadFavorite, saveFavorite } from '../infrastructure/preferences'
import { readFileText } from '../infrastructure/read-file'
import type { Person } from '../domain/person'
import {
  changeEvent,
  initialArchive,
  type Archive,
  type LifeEvent,
  type DocumentRef,
} from '../domain/history'
import { ARCHIVE_REPOSITORY } from '../infrastructure/archive-repository'
import { download, portable, unpack } from '../infrastructure/documents'

@Injectable({ providedIn: 'root' })
export class FamilyStore {
  private readonly repo = inject(ARCHIVE_REPOSITORY)
  readonly local = !!this.repo
  private readonly archive = signal(initialArchive([]))
  private readonly sessionFiles = new Map<string, Blob>()
  private readonly evidence = computed(() => reviewEvidence(this.archive()))
  readonly people = computed(() => this.evidence().people)
  readonly warnings = computed(() => this.evidence().warnings)
  readonly source = computed(() => this.archive().gedcom)
  readonly session = signal(0)
  readonly readOnly = signal(false)
  readonly demo = signal(false)
  readonly exported = signal(false)
  readonly startId = signal('')
  readonly home = computed(
    () => this.index().get(this.favorite()) ?? this.index().get(this.startId()) ?? this.people()[0],
  )
  readonly kinship = computed(() => familyPaths(this.people(), this.home()?.id ?? ''))
  readonly recent = signal<string[]>([])
  readonly stars = signal<string[]>([])
  visit(id: string) {
    this.recent.update((list) => [id, ...list.filter((i) => i !== id)].slice(0, 20))
  }
  star(id: string) {
    this.stars.update((list) => (list.includes(id) ? list.filter((i) => i !== id) : [id, ...list]))
  }
  discover() {
    if (this.ready() || this.busy() || this.pending() || this.error()) return
    this.demo.set(true)
    this.show(example())
  }
  exitExample() {
    if (!this.demo() || this.busy()) return
    this.demo.set(false)
    this.show(initialArchive([]))
  }
  readonly dirty = signal(false)
  readonly ready = computed(() => this.people().length > 0)
  readonly pending = signal<
    (ReturnType<typeof unpack> & ReturnType<typeof planImport> & { label: string }) | null
  >(null)
  readonly events = computed(() => this.archive().events)
  readonly index = computed(() => new Map(this.people().map((p) => [p.id, p])))
  readonly focusId = signal('')
  readonly focus = computed(() => this.index().get(this.focusId()) ?? this.people()[0])
  readonly favorite = signal('')
  readonly busy = signal(false)
  readonly saved = computed(() => this.local && !this.demo() && this.ready())
  readonly error = signal('')
  readonly persistent = this.saved
  relatives(ids: string[]) {
    return ids.map((id) => this.index().get(id)!)
  }
  remember(p: Person) {
    const id = this.favorite() === p.id ? '' : p.id
    try {
      if (!this.demo()) saveFavorite(id)
      this.favorite.set(id)
    } catch {
      this.error.set('Impossible de mémoriser cette préférence.')
    }
  }
  private show(data: Archive, files = new Map<string, Blob>()) {
    this.session.update((n) => n + 1)
    this.recent.set([])
    this.stars.set([])
    this.exported.set(false)
    this.dirty.set(false)
    this.archive.set(data)
    this.sessionFiles.clear()
    files.forEach((value, key) => this.sessionFiles.set(key, value))
    this.startId.set(data.people[0]?.id ?? '')
    this.favorite.set(this.demo() ? '' : loadFavorite())
    this.focusId.set(this.home()?.id ?? '')
    this.error.set('')
  }
  async restore() {
    if (this.busy()) return
    this.busy.set(true)
    try {
      const data = await this.repo?.load()
      if (data) {
        this.show(data)
      }
    } catch {
      this.error.set(
        'Lecture de private/arbre.json impossible. Vérifie le fichier et relance npm start.',
      )
    } finally {
      this.busy.set(false)
    }
  }
  async importFile(file: File) {
    await this.runImport(async () => {
      const raw = await readFileText(file)
      const input = unpack(raw)
      this.pending.set({
        ...input,
        ...planImport(this.archive(), input.archive, raw.trimStart().startsWith('0')),
        label: summary(input.archive),
      })
    })
  }
  async applyImport(merge: boolean, start = '') {
    const input = this.pending()
    if (!input || this.demo()) return
    await this.runImport(async () => {
      const next = merge ? enrich(this.archive(), input.archive) : input.archive
      const files = merge ? new Map(this.sessionFiles) : input.files
      if (this.repo) {
        if (!merge) await this.upload(files)
        await this.repo.save(next, true)
      }
      this.show(next, this.repo ? undefined : files)

      if (!merge && start && this.index().has(start)) {
        this.favorite.set('')
        this.startId.set(start)
        this.focusId.set(start)
      }
      this.dirty.set(merge && !this.local)
      this.pending.set(null)
    })
  }
  private async runImport(action: () => Promise<void>) {
    if (this.busy()) return
    this.busy.set(true)
    this.error.set('')
    try {
      await action()
    } catch (error) {
      this.error.set('Import interrompu. ' + (error instanceof Error ? error.message : ''))
    } finally {
      this.busy.set(false)
    }
  }
  private async upload(files: Map<string, Blob>) {
    for (const [id, blob] of files) await this.repo!.upload(id, blob)
  }
  exportSource() {
    const source = this.source()
    if (source) download(new Blob([source], { type: 'text/plain;charset=utf-8' }), 'source.ged')
  }
  async commit(
    previous: LifeEvent | undefined,
    event: LifeEvent | null,
    files = new Map<string, Blob>(),
  ) {
    if (this.demo()) throw Error('Exemple en lecture seule.')
    if (this.busy()) throw Error('Une sauvegarde est déjà en cours.')
    this.busy.set(true)
    try {
      const next = changeEvent(this.archive(), previous, event)
      if (this.persistent() && this.repo) {
        await this.upload(files)
        await this.repo.save(next, false)
      } else {
        files.forEach((blob, id) => this.sessionFiles.set(id, blob))
        for (const d of previous?.documents ?? [])
          if (!event?.documents.some((n) => n.id === d.id)) this.sessionFiles.delete(d.id)
      }
      this.archive.set(next)
      this.exported.set(false)
      this.dirty.set(!this.local)
    } finally {
      this.busy.set(false)
    }
  }
  async document(doc: DocumentRef) {
    const blob = this.persistent() ? await this.repo!.download(doc) : this.sessionFiles.get(doc.id)
    if (!blob || blob.size !== doc.size) throw Error('Document indisponible.')
    return blob
  }
  async exportFile() {
    this.busy.set(true)
    try {
      download(await portable(this.archive(), (doc) => this.document(doc)), 'racines.json')
      this.exported.set(true)
      this.dirty.set(false)
    } catch {
      this.error.set('Export annulé. Vérifie que tous les documents sont disponibles.')
    } finally {
      this.busy.set(false)
    }
  }
}
