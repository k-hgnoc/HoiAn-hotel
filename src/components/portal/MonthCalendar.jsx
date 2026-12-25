import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toISODate, todayISO } from '../../utils/dates'

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const CELL = {
  pending: 'bg-gold/45 text-forest-900',
  confirmed: 'bg-forest/80 text-warm',
  checked_in: 'bg-forest-800 text-warm',
  checked_out: 'bg-wood/20 text-wood',
}
export const LEGEND = [
  ['bg-gold/45', 'Chờ xác nhận'], ['bg-forest/80', 'Đã xác nhận'], ['bg-forest-800', 'Đang ở'], ['bg-wood/20', 'Đã trả phòng'],
]

// Lịch tháng: tô các đêm đã đặt; nếu `selectable` thì cho chọn khoảng ngày nhận – trả phòng.
export default function MonthCalendar({ stays = [], range, onPick, selectable = false, showLegend = true }) {
  const today = todayISO()
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const active = useMemo(() => stays.filter((s) => s.status !== 'cancelled'), [stays])

  const cells = useMemo(() => {
    const y = cursor.getFullYear(), m = cursor.getMonth()
    const offset = (new Date(y, m, 1).getDay() + 6) % 7
    const total = new Date(y, m + 1, 0).getDate()
    return Array.from({ length: Math.ceil((offset + total) / 7) * 7 }, (_, i) => {
      const day = i - offset + 1
      return day < 1 || day > total ? null : { day, iso: toISODate(new Date(y, m, day)) }
    })
  }, [cursor])

  const move = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))
  const { start, end } = range || {}

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => move(-1)} className="rounded-lg p-1.5 text-wood hover:bg-wood-soft" aria-label="Tháng trước"><ChevronLeft className="h-5 w-5" /></button>
        <p className="font-display text-lg font-semibold capitalize text-forest">Tháng {cursor.getMonth() + 1}, {cursor.getFullYear()}</p>
        <button type="button" onClick={() => move(1)} className="rounded-lg p-1.5 text-wood hover:bg-wood-soft" aria-label="Tháng sau"><ChevronRight className="h-5 w-5" /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEK.map((w) => <span key={w} className="pb-1 text-xs font-medium text-wood/70">{w}</span>)}
        {cells.map((c, i) => {
          if (!c) return <span key={i} />
          const stay = active.find((s) => c.iso >= s.check_in && c.iso < s.check_out)
          const checkout = !stay && active.some((s) => s.check_out === c.iso)
          const inRange = start && end && c.iso > start && c.iso < end
          const isEdge = c.iso === start || c.iso === end
          const past = c.iso < today
          let cls = 'text-forest-900 hover:bg-wood-soft'
          if (stay) cls = CELL[stay.status] || CELL.confirmed
          if (past && !stay) cls = 'text-wood/40'
          if (inRange) cls = 'bg-gold-soft text-forest-900'
          if (isEdge) cls = 'bg-gold text-forest-900 font-semibold'
          const label = `${c.day}/${cursor.getMonth() + 1}${stay ? ` – đặt phòng ${stay.code}` : ''}`
          return (
            <button key={c.iso} type="button" disabled={!selectable || past} onClick={() => onPick?.(c.iso)}
              aria-label={label} title={stay ? `${stay.code} · ${stay.rooms}` : undefined}
              className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sm transition-colors disabled:cursor-default ${cls} ${c.iso === today ? 'ring-2 ring-gold ring-offset-1' : ''}`}>
              {c.day}
              {checkout && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-wood" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      {showLegend && (
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-wood">
          {LEGEND.map(([c, l]) => <li key={l} className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${c}`} />{l}</li>)}
          {selectable && <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-gold" />Ngày bạn chọn</li>}
          <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-wood" />Ngày trả phòng</li>
        </ul>
      )}
    </div>
  )
}
