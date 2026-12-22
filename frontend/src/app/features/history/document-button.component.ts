import { Component, ChangeDetectionStrategy, inject, input, signal } from '@angular/core'
import type { DocumentRef } from '../../domain/history'
import { download } from '../../infrastructure/documents'
import { FamilyStore } from '../../application/family.store'

@Component({
  selector: 'document-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
      class="file"
      (click)="save()"
      [disabled]="loading()"
      [attr.aria-label]="'Télécharger ' + file().name"
    >
      ↓ {{ file().name }}
    </button>
    @if (error()) {
      <p role="alert">Ce document est introuvable. Vérifie la sauvegarde locale.</p>
    }`,
  styles: [
    '.file{font-weight:500;display:block;margin-top:8px;background:#f6f7f2;text-align:left;overflow-wrap:anywhere;max-width:100%}',
  ],
})
export class DocumentButtonComponent {
  private store = inject(FamilyStore)
  readonly file = input.required<DocumentRef>()
  readonly error = signal(false)
  readonly loading = signal(false)
  async save() {
    this.error.set(false)
    this.loading.set(true)
    const doc = this.file()
    try {
      download(await this.store.document(doc), doc.name)
    } catch {
      this.error.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
