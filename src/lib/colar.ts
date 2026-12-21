/** Colagem inteligente: reconhece link do YouTube (busca o título) e texto longo (parece roteiro). Não muda nada sozinha. */
import { splitCapture } from './text'

export const isYoutube = (u: string) => /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?|shorts\/|live\/)|youtu\.be\/)/i.test(u.trim())
/** Texto que parece roteiro: comprido e com quebras de linha. */
export const looksLikeScript = (t: string) => t.trim().length > 280 && /\n/.test(t.trim())
/** Primeira linha (até 90 letras) para virar título. */
export const firstLine = (t: string) => { const l = t.trim().split('\n')[0].trim(); return l.length > 90 ? l.slice(0, 89).trimEnd() + '…' : l }

const cache = new Map<string, string | null>()
/** Título público de um vídeo do YouTube (oEmbed, sem login). Sem internet ou sem resposta: null. */
export async function youtubeTitle(text: string): Promise<string | null> {
  const { url, text: rest } = splitCapture(text)
  if (!url || rest || !isYoutube(url)) return null
  if (cache.has(url)) return cache.get(url)!
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url))
    const t = r.ok ? ((await r.json()).title as string) || null : null
    cache.set(url, t)
    return t
  } catch { return null }
}
