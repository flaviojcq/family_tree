import { InjectionToken, isDevMode } from '@angular/core'
import type { Archive, DocumentRef } from '../domain/history'
import { readArchive } from '../domain/history'

export interface ArchiveRepository {
  load(): Promise<Archive | null>
  save(archive: Archive, replace: boolean): Promise<void>
  upload(id: string, blob: Blob): Promise<void>
  download(doc: DocumentRef): Promise<Blob>
}

class LocalRepository implements ArchiveRepository {
  private revision: string | null = null
  private readonly url = '/api/racines'
  private async request(path = '', options: RequestInit = {}) {
    const res = await fetch(this.url + path, {
      cache: 'no-store',
      redirect: 'error',
      ...options,
      headers: { 'X-Racines': 'local', ...options.headers },
    })
    if (res.status === 412 || res.status === 409)
      throw Error('La sauvegarde a changé. Recharge la page avant de réessayer.')
    if (res.status === 413) throw Error('Archive trop volumineuse pour le stockage local.')
    if (!res.ok)
      throw Error('Accès au stockage impossible. Vérifie le serveur local et les fichiers.')
    return res
  }
  async load() {
    const response = await this.request()
    const data = response.status === 204 ? null : readArchive(await response.text())
    this.revision = response.headers.get('etag')
    return data
  }
  async save(archive: Archive, replace: boolean) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.revision) headers['If-Match'] = this.revision
    else headers['If-None-Match'] = '*'
    if (replace) headers['X-Racines-Import'] = 'replace'
    const response = await this.request('', {
      method: 'PUT',
      body: JSON.stringify(archive),
      headers,
    })
    if (response.status !== 204) throw Error('Sauvegarde non confirmée.')
    this.revision = response.headers.get('etag')
  }
  async upload(id: string, blob: Blob) {
    await this.request('/documents/' + id, {
      method: 'PUT',
      body: blob,
      headers: { 'Content-Type': 'application/octet-stream' },
    })
  }
  async download(doc: DocumentRef) {
    return (await this.request('/documents/' + doc.id)).blob()
  }
}
export const ARCHIVE_REPOSITORY = new InjectionToken<ArchiveRepository | null>(
  'ArchiveRepository',
  {
    providedIn: 'root',
    factory: () =>
      isDevMode() &&
      location.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
        ? new LocalRepository()
        : null,
  },
)
