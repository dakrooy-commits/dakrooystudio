import type { Format, Stage } from '../types'
export const STAGES: Stage[] = ['ideia', 'fazendo', 'agendado', 'publicado']
export const STAGE: Record<Stage, string> = { ideia: 'Ideia', fazendo: 'Fazendo', agendado: 'Agendado', publicado: 'Publicado' }
export const FORMAT: Record<Format, string> = { short: 'Short', longo: 'Longo', '': 'Sem formato' }
