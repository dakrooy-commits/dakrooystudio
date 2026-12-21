import * as Clipboard from 'expo-clipboard'
import { play } from './som'
import { toast } from '../ui/overlay'
export const copy = (t: string, msg = 'Copiado') => Clipboard.setStringAsync(t).then(() => { play('copy'); toast(msg) }, () => { play('erro'); toast('Não deu para copiar') })
