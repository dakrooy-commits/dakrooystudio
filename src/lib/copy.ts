import * as Clipboard from 'expo-clipboard'
import { toast } from '../ui/overlay'
export const copy = (t: string, msg = 'Copiado') => Clipboard.setStringAsync(t).then(() => toast(msg), () => toast('Não deu para copiar'))
