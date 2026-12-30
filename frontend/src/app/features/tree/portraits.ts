import { effect, signal, type Signal } from '@angular/core'
import type { FamilyStore } from '../../application/family.store'
import type { TreeOccurrence } from '../../domain/genealogy/occurrences'

export function portraits(
  store: FamilyStore,
  enabled: Signal<boolean>,
  visible: Signal<Map<string, TreeOccurrence[]>>,
) {
  const photos = signal(new Map<string, string>())
  effect((cleanup) => {
    const urls = new Map<string, string>()
    let active = true
    photos.set(urls)
    cleanup(() => {
      active = false
      for (const url of urls.values()) URL.revokeObjectURL(url)
    })
    if (!enabled()) return
    const ids = visible()
    const seen = new Set<string>()
    for (const event of store.events()) {
      const [id] = event.personIds
      if (
        event.personIds.length !== 1 ||
        !ids.has(id) ||
        seen.has(id) ||
        event.title.trim().toLowerCase() !== 'portrait'
      )
        continue
      const doc = event.documents.find((d) => d.type.startsWith('image/'))
      if (!doc) continue
      seen.add(id)
      void store
        .document(doc)
        .then((blob) => {
          if (!active) return
          urls.set(id, URL.createObjectURL(blob.slice(0, blob.size, doc.type)))
          photos.set(new Map(urls))
        })
        .catch(() => {
          /* Keep initials when a local attachment is unavailable. */
        })
    }
  })
  return photos.asReadonly()
}
