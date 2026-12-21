import { useEffect, useState } from 'react'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { kv } from './kv'
import { uid } from './text'

const cache = new Map<string, string>()
export async function putMedia(dataUri: string, id = uid()) {
  await kv.set('img-' + id, dataUri)
  cache.set(id, dataUri)
  return id
}
export async function getMedia(id: string) {
  const hit = cache.get(id)
  if (hit) return hit
  const v = await kv.get('img-' + id)
  if (v) cache.set(id, v)
  return v
}
/** Escolhe uma imagem, reduz para até 1280 px e guarda uma cópia no app. */
export async function pickImage(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
  if (r.canceled) return null
  const a = r.assets[0]
  const ctx = ImageManipulator.manipulate(a.uri)
  if (Math.max(a.width, a.height) > 1280) ctx.resize(a.width >= a.height ? { width: 1280 } : { height: 1280 })
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: true })
  return putMedia('data:image/jpeg;base64,' + (out.base64 ?? '').replace(/^data:[^,]+,/, ''))
}
export function useMedia(id?: string) {
  const [uri, set] = useState<string | undefined>(id ? cache.get(id) : undefined)
  useEffect(() => {
    let on = true
    if (!id) set(undefined)
    else getMedia(id).then((v) => on && set(v ?? undefined), () => {})
    return () => { on = false }
  }, [id])
  return id ? uri : undefined
}
