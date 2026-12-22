/**
 * Conquistas permanentes: marcos reais da jornada. Uma vez desbloqueada, fica (mesmo se um número cair).
 * Nenhuma incentiva publicar demais: as secretas premiam constância saudável e reflexão.
 */
import type { Data } from '../types'
import { facts, type Facts } from './fatos'

export type Cat = 'producao' | 'distribuicao' | 'constancia' | 'crescimento' | 'estrategia' | 'secreta'
export const CATS: [Cat, string][] = [['producao', 'Produção'], ['distribuicao', 'Distribuição'], ['constancia', 'Constância'], ['crescimento', 'Crescimento'], ['estrategia', 'Estratégia'], ['secreta', 'Secretas']]
export interface Badge { id: string; cat: Cat; name: string; desc: string; icon: string; goal: number; value: (f: Facts) => number | undefined; secret?: boolean }

const b = (x: boolean) => (x ? 1 : 0)
export const BADGES: Badge[] = [
  { id: 'primeiro-passo', cat: 'producao', name: 'Primeiro Passo', desc: 'Publicar o primeiro vídeo longo.', icon: 'flag', goal: 1, value: (f) => f.longos },
  { id: 'content-machine', cat: 'producao', name: 'Máquina de Conteúdo', desc: 'Publicar 10 vídeos longos.', icon: 'film', goal: 10, value: (f) => f.longos },
  { id: 'centenario', cat: 'producao', name: 'Centenário', desc: 'Chegar a 100 publicações.', icon: 'award', goal: 100, value: (f) => f.pubs },
  { id: 'campanha-perfeita', cat: 'producao', name: 'Campanha Perfeita', desc: 'Concluir uma campanha publicando todos os Shorts planejados.', icon: 'target', goal: 1, value: (f) => b(f.campanhaPerfeita) },
  { id: 'multiplicador', cat: 'distribuicao', name: 'Multiplicador', desc: 'Publicar 5 Shorts de um mesmo vídeo longo.', icon: 'layers', goal: 5, value: (f) => f.maxShortsOneLong },
  { id: 'mestre-distribuicao', cat: 'distribuicao', name: 'Mestre da Distribuição', desc: 'Publicar 50 Shorts.', icon: 'send', goal: 50, value: (f) => f.shorts },
  { id: 'estoque-cheio', cat: 'distribuicao', name: 'Estoque Cheio', desc: 'Ter duas semanas de Shorts prontos ou agendados.', icon: 'package', goal: 14, value: (f) => f.stockDays },
  { id: 'reaproveitamento', cat: 'distribuicao', name: 'Reaproveitamento', desc: 'Publicar um Short de um vídeo longo com mais de 2 meses.', icon: 'repeat', goal: 1, value: (f) => b(f.reaproveitou) },
  { id: 'on-fire', cat: 'constancia', name: 'Em Chamas', desc: 'Bater a meta 4 semanas seguidas.', icon: 'flame', goal: 4, value: (f) => f.streak },
  { id: 'ritmo', cat: 'constancia', name: 'Ritmo de Criador', desc: 'Bater a meta em 12 semanas.', icon: 'calendar-check', goal: 12, value: (f) => f.weeksMet },
  { id: 'comunidade-100', cat: 'crescimento', name: 'Primeira Comunidade', desc: 'Chegar a 100 inscritos.', icon: 'users', goal: 100, value: (f) => f.inscritos },
  { id: 'inscritos-1000', cat: 'crescimento', name: 'Ascensão', desc: 'Chegar a 1.000 inscritos.', icon: 'trending-up', goal: 1000, value: (f) => f.inscritos },
  { id: 'inscritos-10000', cat: 'crescimento', name: 'Elite', desc: 'Chegar a 10.000 inscritos.', icon: 'crown', goal: 10000, value: (f) => f.inscritos },
  { id: 'views-100k', cat: 'crescimento', name: 'Cem Mil Olhos', desc: '100 mil visualizações no canal.', icon: 'eye', goal: 100000, value: (f) => f.views },
  { id: 'views-1m', cat: 'crescimento', name: 'Milhão', desc: '1 milhão de visualizações no canal.', icon: 'gem', goal: 1000000, value: (f) => f.views },
  { id: 'fora-da-curva', cat: 'estrategia', name: 'Fora da Curva', desc: 'Ter um vídeo muito acima da mediana comparável.', icon: 'zap', goal: 1, value: (f) => b(f.foraDaCurva) },
  { id: 'descoberta', cat: 'estrategia', name: 'Descoberta', desc: 'Concluir um experimento com uma conclusão escrita.', icon: 'flask-conical', goal: 1, value: (f) => f.experimentos },
  { id: 'cientista', cat: 'estrategia', name: 'Cientista do Algoritmo', desc: 'Concluir 10 experimentos.', icon: 'microscope', goal: 10, value: (f) => f.experimentos },
  { id: 'volta-por-cima', cat: 'secreta', secret: true, name: 'Volta por Cima', desc: 'Voltar a publicar depois de duas semanas de pausa. Descansar faz parte.', icon: 'sunrise', goal: 1, value: (f) => b(f.voltaPorCima) },
  { id: 'familia-unida', cat: 'secreta', secret: true, name: 'Família Unida', desc: 'Publicar 3 Shorts nas duas semanas depois do vídeo longo.', icon: 'heart', goal: 1, value: (f) => b(f.familiaUnida) },
  { id: 'diario-de-bordo', cat: 'secreta', secret: true, name: 'Diário de Bordo', desc: 'Escrever o aprendizado da semana 4 vezes.', icon: 'book-open', goal: 4, value: (f) => f.aprendizados },
]

/** Desbloqueia o que foi alcançado. Na primeira avaliação, marca como reconhecido do histórico. Nunca tira. */
export function evaluateBadges(d: Data, now: string, first: boolean) {
  const f = facts(d, now)
  for (const x of BADGES) {
    if (d.journey.badges[x.id]) continue
    const v = x.value(f)
    if (v !== undefined && v >= x.goal) d.journey.badges[x.id] = first ? { at: now, hist: true } : { at: now }
  }
}

export interface BadgeState { badge: Badge; unlocked?: { at: string; hist?: boolean }; value?: number }
export function badgeStates(d: Data, now = new Date().toISOString()): BadgeState[] {
  const f = facts(d, now)
  return BADGES.map((badge) => ({ badge, unlocked: d.journey.badges[badge.id], value: badge.value(f) }))
}
export const badgeById = (id: string) => BADGES.find((x) => x.id === id)
