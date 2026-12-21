import { Directory, File, Paths } from 'expo-file-system'
export const desktop = undefined as import('./kv').Desktop | undefined

const dir = new Directory(Paths.document, 'estudio')
const file = (k: string, ext = 'txt') => {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true })
  return new File(dir, `${k}.${ext}`)
}
function write(k: string, v: string) {
  // Grava ao lado e só então substitui: uma queda no meio não perde a versão anterior.
  const tmp = file(k, 'tmp')
  if (tmp.exists) tmp.delete()
  tmp.create()
  tmp.write(v)
  const cur = file(k)
  if (cur.exists) {
    const bak = file(k, 'bak')
    if (bak.exists) bak.delete()
    cur.move(bak)
  }
  tmp.move(file(k))
}
export const kv = {
  async get(k: string): Promise<string | null> {
    for (const ext of ['txt', 'bak']) {
      const f = file(k, ext)
      if (f.exists) {
        const t = await f.text()
        if (t) return t
      }
    }
    return null
  },
  async set(k: string, v: string) { write(k, v) },
  async del(k: string) { for (const e of ['txt', 'bak', 'tmp']) { const f = file(k, e); if (f.exists) f.delete() } },
  setNow(k: string, v: string) { write(k, v) },
}
