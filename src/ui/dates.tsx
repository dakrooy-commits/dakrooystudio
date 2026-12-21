import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { addMonths, longDay, monthGrid, monthTitle, shortDay, validTime, WD } from '../lib/date'
import { today } from '../store'
import { ON_PINK, PINK, useColors } from '../theme'
import { Btn, Field, IconBtn, Row, Txt } from './base'
import { Sheet } from './overlay'

export function Calendar({ value, onPick, marks }: { value?: string; onPick: (d: string) => void; marks?: (d: string) => React.ReactNode }) {
  const c = useColors()
  const t = today()
  const [m, setM] = useState((value ?? t).slice(0, 8) + '01')
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconBtn icon="chevron-left" label="Mês anterior" onPress={() => setM(addMonths(m, -1))} />
        <Txt bold>{monthTitle(m)}</Txt>
        <IconBtn icon="chevron-right" label="Próximo mês" onPress={() => setM(addMonths(m, 1))} />
      </Row>
      <Row>{[1, 2, 3, 4, 5, 6, 0].map((d) => <Txt key={d} v="meta" sub style={{ flex: 1, textAlign: 'center' }}>{WD[d]}</Txt>)}</Row>
      <Row wrap>
        {monthGrid(m).map((d) => {
          const on = d === value
          return (
            <Pressable key={d} role="button" aria-label={longDay(d)} aria-pressed={on} onPress={() => onPick(d)} style={{ width: `${100 / 7}%`, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? PINK : 'transparent', borderWidth: d === t && !on ? 2 : 0, borderColor: c.ink }}>
                <Txt bold={on} color={on ? ON_PINK : d.slice(0, 7) === m.slice(0, 7) ? c.ink : c.sub}>{+d.slice(8)}</Txt>
              </View>
              {marks?.(d)}
            </Pressable>
          )
        })}
      </Row>
    </View>
  )
}
/** Digitar 1800 vira 18:00. */
export const maskTime = (t: string) => { const n = t.replace(/\D/g, '').slice(0, 4); return n.length > 2 ? n.slice(0, 2) + ':' + n.slice(2) : n }

export function DateSheet({ title, day, time, needTime, onSave, onClear, onClose, save = 'Salvar data' }: { title: string; day?: string; time?: string; needTime?: boolean; onSave: (day: string, time: string) => void; onClear?: () => void; onClose: () => void; save?: string }) {
  const [d, setD] = useState(day)
  const [t, setT] = useState(time ?? (needTime ? '18:00' : ''))
  const bad = needTime ? !validTime(t) : !!t && !validTime(t)
  return (
    <Sheet title={title} onClose={onClose} width={420}
      footer={<><Btn label={save} kind="pink" disabled={!d || bad} onPress={() => { onSave(d!, t); onClose() }} />{onClear && <Btn label="Remover data" kind="ghost" onPress={() => { onClear(); onClose() }} />}</>}>
      <Calendar value={d} onPick={setD} />
      <Field label={needTime ? 'Horário' : 'Horário (opcional)'} value={t} onChangeText={(x) => setT(maskTime(x))} placeholder="18:00" inputMode="numeric" error={bad && t.length > 4 ? 'Use um horário entre 00:00 e 23:59' : undefined} />
    </Sheet>
  )
}
export function DateButton({ label, day, time, onSave, onClear }: { label: string; day?: string; time?: string; onSave: (d: string, t: string) => void; onClear?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Btn small icon="calendar" label={day ? `${shortDay(day, today())}${time ? ', ' + time : ''}` : label} onPress={() => setOpen(true)} />
      {open && <DateSheet title={label} day={day} time={time} onSave={onSave} onClear={day ? onClear : undefined} onClose={() => setOpen(false)} />}
    </>
  )
}
