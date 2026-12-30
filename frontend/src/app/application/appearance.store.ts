import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core'
import { original, sizes, type Options } from '../domain/appearance'
import { loadAppearance, saveAppearance } from '../infrastructure/preferences'

@Injectable({ providedIn: 'root' })
export class AppearanceStore {
  readonly options = signal(loadAppearance())
  readonly error = signal(false)
  readonly factor = computed(() => sizes[this.options().size])
  private readonly system = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
  private readonly night = signal(this.system?.matches ?? false)
  readonly dark = computed(
    () =>
      this.options().theme === 'Sombre' || (this.options().theme === 'Automatique' && this.night()),
  )
  constructor() {
    const update = () => this.night.set(!!this.system?.matches)
    this.system?.addEventListener('change', update)
    inject(DestroyRef).onDestroy(() => this.system?.removeEventListener('change', update))
  }
  change(patch: Partial<Options>) {
    const value = { ...this.options(), ...patch }
    this.options.set(value)
    try {
      saveAppearance(value)
      this.error.set(false)
    } catch {
      this.error.set(true)
    }
  }
  reset() {
    this.change(original)
  }
}
