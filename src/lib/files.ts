import { desktop } from './kv'
export async function exportText(name: string, content: string, mime: string): Promise<boolean> {
  if (desktop) return desktop.saveFile(name, content)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type: mime }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  return true
}
export function pickText(): Promise<string | null> {
  return new Promise((ok, no) => {
    const i = document.createElement('input')
    i.type = 'file'
    i.accept = '.json,application/json'
    i.onchange = () => { const f = i.files?.[0]; f ? f.text().then(ok, no) : ok(null) }
    i.oncancel = () => ok(null)
    i.click()
  })
}
