import * as DocumentPicker from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
export async function exportText(name: string, content: string, mime: string): Promise<boolean> {
  const f = new File(Paths.cache, name)
  if (f.exists) f.delete()
  f.create()
  f.write(content)
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name })
  return true
}
export async function pickText(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true })
  return r.canceled ? null : new File(r.assets[0].uri).text()
}
