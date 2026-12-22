/** Armazenamento no Windows (arquivos via Electron) e no navegador (IndexedDB). No celular, ver kv.native.ts. */
export interface Desktop {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  setSync(key: string, value: string): boolean
  del(key: string): Promise<void>
  saveFile(name: string, content: string): Promise<boolean>
  notify(title: string, body: string): void
  setHotkey?(acc: string): Promise<boolean>
  quickCapture?(text: string): void
  onQuickCapture?(cb: (text: string) => void): () => void
  testQuick?(): Promise<void>
  checkUpdate(): Promise<UpdateInfo>
  installUpdate(): Promise<{ ok: boolean; error?: string; path?: string }>
  onUpdateProgress(cb: (pct: number) => void): () => void
  yt: {
    connect(id: string, secret: string): Promise<{ ok: boolean; error?: string; missing?: boolean }>
    cancel(): Promise<void>
    get(url: string): Promise<{ status: number; body: any }>
    request(method: string, url: string, type?: string, body?: string): Promise<{ status: number; body: any }>
    connectDrive(): Promise<{ ok: boolean; error?: string; missing?: boolean }>
    status(): Promise<{ clientId: string; connected: boolean; scopes?: string[]; drive?: boolean }>
    disconnect(which?: 'yt' | 'drive'): Promise<void>
  }
}
export const desktop: Desktop | undefined = (globalThis as any).estudio

let db: Promise<IDBDatabase> | undefined
const open = () =>
  (db ??= new Promise((ok, no) => {
    const r = indexedDB.open('estudio', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  }))
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open()
  return new Promise((ok, no) => {
    const tx = d.transaction('kv', mode)
    const r = f(tx.objectStore('kv'))
    tx.oncomplete = () => ok(r.result)
    tx.onerror = () => no(tx.error)
    tx.onabort = () => no(tx.error)
  })
}
export const kv = {
  get: async (k: string): Promise<string | null> => (desktop ? desktop.get(k) : ((await run('readonly', (s) => s.get(k))) ?? null)),
  set: async (k: string, v: string): Promise<void> => { desktop ? await desktop.set(k, v) : await run('readwrite', (s) => s.put(v, k)) },
  del: async (k: string): Promise<void> => { desktop ? await desktop.del(k) : await run('readwrite', (s) => s.delete(k)) },
  /** Usado ao fechar a janela, quando não há tempo para esperar. */
  setNow(k: string, v: string) { if (desktop) desktop.setSync(k, v); else void kv.set(k, v) },
}

export interface UpdateInfo {
  current: string
  configured: boolean
  latest?: string | null
  available?: boolean
  notes?: string
  page?: string
  download?: string
  canInstall?: boolean
  date?: string
  error?: string
}
