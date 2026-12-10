import type { Data, Kid, MoveType } from '../types'
import { addDays } from './time'

/** Example kids (names given by the caller, so they follow the interface language). */
export function sampleKids(names: [string, string, string], today: string): Kid[] {
  const from = addDays(today, -7)
  let n = 0
  const mv = (days: number[], time: string, type: MoveType, note = '') => ({ id: `ex${++n}`, days, time, type, note })
  const kid = (id: string, name: string, rate: number, days: number[], moves: Kid['moves']): Kid => ({
    id,
    name,
    rate,
    days,
    paused: false,
    pauses: [],
    auto: true,
    autoFrom: from,
    paidTo: null,
    moves,
  })
  const wk = [1, 2, 3, 4, 5]
  return [
    kid('exA', names[0], 25, wk, [
      mv(wk, '07:30', 'arrivo'),
      mv(wk, '08:00', 'scuola'),
      mv([1, 2, 4, 5], '12:00', 'pranzo'),
      mv([1, 2, 4, 5], '13:30', 'ritorno'),
      mv([1, 3, 5], '15:30', 'uscitaScuola'),
      mv([1, 3, 5], '16:00', 'parco'),
      mv([1, 3, 5], '17:30', 'consegna'),
    ]),
    kid('exB', names[1], 22, [1, 2, 3, 4], [
      mv([1, 2, 3, 4], '08:30', 'asilo'),
      mv([1, 2, 3, 4], '12:00', 'uscitaAsilo'),
      mv([1, 2, 3, 4], '12:30', 'pranzoCasa'),
      mv([2], '15:00', 'terapia'),
      mv([1, 2, 3, 4], '17:00', 'casa'),
    ]),
    kid('exC', names[2], 20, [3, 5], [mv([3], '14:00', 'spagnolo'), mv([3, 5], '14:00', 'arrivo'), mv([3, 5], '16:00', 'merenda'), mv([3, 5], '18:00', 'casa')]),
  ]
}

export const isSample = (d: Data) => d.kids.some((k) => k.id.startsWith('ex'))
