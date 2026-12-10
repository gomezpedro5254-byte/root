import { describe, expect, it } from 'vitest'
import { emptyData, type Data, type Kid } from '../types'
import { parseData } from '../store'
import { alarmTime, autoDetail, careBlocks, itemsFor, pay, pendingMins, undoPay } from './plan'
import { addDays, fmtMins, snap, TIMES, weekday } from './time'
import { packQr, parseBackup, qrMatrix, qrVariants, unpackQr } from './transfer'
import { sampleKids } from './sample'

const MON = '2026-12-07'

function kid(over: Partial<Kid> = {}): Kid {
  return {
    id: 'k1',
    name: 'Luca',
    rate: 24,
    days: [1, 2, 3, 4, 5],
    paused: false,
    pauses: [],
    auto: true,
    autoFrom: MON,
    paidTo: null,
    moves: [
      { id: 'a', days: [1, 2, 3, 4, 5], time: '07:30', type: 'arrivo', note: '' },
      { id: 'b', days: [1, 2, 3, 4, 5], time: '08:00', type: 'scuola', note: '' },
      { id: 'c', days: [1], time: '15:30', type: 'uscitaScuola', note: '' },
      { id: 'd', days: [1], time: '16:00', type: 'parco', note: '' },
      { id: 'e', days: [1], time: '17:30', type: 'consegna', note: '' },
    ],
    ...over,
  }
}
const data = (k: Kid, more: Partial<Data> = {}): Data => ({ ...emptyData(), kids: [k], ...more })

describe('time', () => {
  it('offers every half hour from 06:00 to 22:00', () => {
    expect(TIMES[0]).toBe('06:00')
    expect(TIMES.at(-1)).toBe('22:00')
    expect(TIMES).toHaveLength(33)
    expect(snap('07:14')).toBe('07:00')
    expect(snap('23:40')).toBe('22:00')
    expect(snap('xx')).toBe('08:00')
  })
  it('handles dates and durations', () => {
    expect(weekday(MON)).toBe(1)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(fmtMins(90)).toBe('1 h 30 min')
    expect(fmtMins(-30)).toBe('−30 min')
  })
})

describe('day plan', () => {
  it('builds the day from the routine plus changes', () => {
    const d = data(kid(), {
      days: { [MON]: { ov: { b: { time: '08:30' }, c: { cancel: true } }, extras: [{ id: 'x', kidId: 'k1', time: '12:00', type: 'altro', note: 'Dentista' }], done: {}, alarms: [] } },
    })
    const items = itemsFor(d, MON)
    expect(items.map((i) => `${i.time} ${i.type}${i.cancelled ? '×' : ''}`)).toEqual([
      '07:30 arrivo',
      '08:30 scuola',
      '12:00 altro',
      '15:30 uscitaScuola×',
      '16:00 parco',
      '17:30 consegna',
    ])
    expect(itemsFor(d, addDays(MON, 1))).toHaveLength(2)
    expect(itemsFor(d, addDays(MON, 5))).toHaveLength(0) // Saturday
  })

  it('a paused kid disappears from the day, but billing follows the pause dates', () => {
    const d = data(kid({ paused: true, pauses: [[addDays(MON, 1), null]] }))
    expect(itemsFor(d, MON)).toHaveLength(0)
    expect(itemsFor(d, MON, true)).toHaveLength(5)
    expect(itemsFor(d, addDays(MON, 1), true)).toHaveLength(0)
  })
})

describe('automatic hours', () => {
  it('counts the stretches with the kid', () => {
    const d = data(kid())
    expect(careBlocks(d, d.kids[0]!, MON)).toEqual([
      [450, 480],
      [930, 1050],
    ])
  })

  it('a drop-off without a pick-up counts half an hour', () => {
    const k = kid({ moves: [{ id: 'a', days: [1], time: '08:30', type: 'asilo', note: '' }] })
    expect(careBlocks(data(k), k, MON)).toEqual([[480, 510]])
  })

  it('stops at now, skips paid time, and pays', () => {
    const k = kid()
    const d = data(k, { hours: [{ id: 'h', kidId: 'k1', mins: 30, date: MON, ts: 1, paid: false }] })
    // Monday 16:20 → counts 07:30–08:00 and 15:30–16:00
    expect(autoDetail(d, k, MON, 16 * 60 + 20).map((x) => x.mins)).toEqual([60])
    expect(pendingMins(d, k, MON, 16 * 60 + 20)).toBe(90)
    const paid = pay(d, 'k1', MON, 16 * 60 + 20, 'p1', 2)
    expect(paid.payments[0]).toMatchObject({ mins: 90, amount: 36, rate: 24 })
    expect(paid.hours[0]!.paid).toBe(true)
    const k2 = paid.kids[0]!
    expect(pendingMins(paid, k2, MON, 16 * 60 + 20)).toBe(0)
    expect(pendingMins(paid, k2, MON, 18 * 60)).toBe(90) // 16:00–17:30
    expect(pendingMins(paid, k2, addDays(MON, 1), 9 * 60)).toBe(120)
    const undone = undoPay(paid, 'p1')
    expect(undone.payments).toHaveLength(0)
    expect(pendingMins(undone, undone.kids[0]!, MON, 16 * 60 + 20)).toBe(90)
  })

  it('manual corrections are added', () => {
    const k = kid({ auto: false })
    const d = data(k, { hours: [{ id: 'h', kidId: 'k1', mins: 120, date: MON, ts: 1, paid: false }, { id: 'h2', kidId: 'k1', mins: -30, date: MON, ts: 1, paid: false }] })
    expect(pendingMins(d, k, MON, 20 * 60)).toBe(90)
  })
})

describe('alarms', () => {
  it('rings at the movement, earlier, or when snoozed', () => {
    const d = data(kid())
    const items = itemsFor(d, MON)
    expect(alarmTime({ id: '1', ref: 'r:b', off: 30, fired: false }, items)?.time).toBe('07:30')
    expect(alarmTime({ id: '1', ref: 'r:b', off: 0, snooze: '08:10', fired: false }, items)?.time).toBe('08:10')
    expect(alarmTime({ id: '1', ref: 'r:zz', fired: false }, items)).toBeNull()
    expect(alarmTime({ id: '1', time: '10:00', fired: false }, items)?.time).toBe('10:00')
  })
})

describe('stored and imported data', () => {
  it('keeps valid fields only', () => {
    const d = parseData({
      kids: [
        { id: 'k1', name: '  Ana ', rate: '20', days: [1, 1, 9, 'x'], moves: [{ id: 'm', days: [1], time: '07:10', type: 'nope', note: 'n'.repeat(300) }], paidTo: { d: 'bad' } },
        { id: '../x', name: '' },
      ],
      days: { '2026-12-07': { ov: { m: { time: '09:00', cancel: 'yes' } }, done: { 'r:m': true, evil: true }, alarms: [{ id: 'a', ref: 'r:m', off: 99 }] }, nope: {} },
      hours: [{ id: 'h', kidId: 'k1', mins: 1e9 }],
      settings: { sound: false },
    })
    expect(d.kids).toHaveLength(1)
    expect(d.kids[0]).toMatchObject({ name: 'Ana', rate: 20, days: [1], auto: true, paidTo: null })
    expect(d.kids[0]!.moves[0]).toMatchObject({ time: '07:00', type: 'altro' })
    expect(d.kids[0]!.moves[0]!.note).toHaveLength(120)
    expect(Object.keys(d.days)).toEqual(['2026-12-07'])
    expect(d.days['2026-12-07']!.ov.m).toEqual({ time: '09:00' })
    expect(d.days['2026-12-07']!.done).toEqual({ 'r:m': true })
    expect(d.days['2026-12-07']!.alarms[0]).toMatchObject({ ref: 'r:m', off: 0 })
    expect(d.hours[0]!.mins).toBe(1440)
    expect(d.settings.sound).toBe(false)
    expect(parseData('x')).toEqual(emptyData())
  })

  it('reads its own backup files only', () => {
    expect(() => parseBackup({ format: 'other' })).toThrow('bad-file')
    const r = parseBackup({
      format: 'root/agenda backup',
      data: { notes: [{ id: 'n1', date: MON, text: 'hola' }] },
      images: [
        { id: 'n1', type: 'image/jpeg', data: 'AAAA' },
        { id: 'n2', type: 'image/jpeg', data: 'AAAA' },
        { id: 'n1', type: 'text/html', data: 'AAAA' },
      ],
    })
    expect(r.data.notes).toHaveLength(1)
    expect(r.images.map((i) => i.id)).toEqual(['n1'])
  })

  it('travels in a QR code and comes back the same', async () => {
    const d: Data = { ...emptyData(), kids: sampleKids(['A', 'B', 'C'], MON) }
    const [full] = qrVariants(d, MON)
    const text = await packQr(full!.data)
    expect(qrMatrix(text)).not.toBeNull()
    const back = await unpackQr(text)
    expect(back.kids).toEqual(d.kids)
    await expect(unpackQr('hola')).rejects.toThrow('bad-file')
    expect(qrMatrix('x'.repeat(4000))).toBeNull()
  })
})
