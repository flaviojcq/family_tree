import { Component, ChangeDetectionStrategy, signal, input, inject, effect } from '@angular/core'
import type { DocumentRef } from '../../domain/history'
import { FamilyStore } from '../../application/family.store'
@Component({
  selector: 'journal-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '@if(url()){<img [src]="url()" [alt]="file().name"/>}@else if(failed()){<small>Image indisponible</small>}',
  styles: [
    'img{width:100%;height:180px;object-fit:contain;display:block;margin-bottom:12px;border-radius:12px}',
  ],
})
export class JournalImageComponent {
  readonly file = input.required<DocumentRef>()
  readonly url = signal('')
  readonly failed = signal(false)
  private readonly store = inject(FamilyStore)
  constructor() {
    effect((cleanup) => {
      const file = this.file()
      let active = true
      let url = ''
      this.url.set('')
      this.failed.set(false)
      void this.store
        .document(file)
        .then((blob) => {
          if (active) {
            url = URL.createObjectURL(blob.slice(0, blob.size, file.type))
            this.url.set(url)
          }
        })
        .catch(() => {
          if (active) this.failed.set(true)
        })
      cleanup(() => {
        active = false
        if (url) URL.revokeObjectURL(url)
      })
    })
  }
}
