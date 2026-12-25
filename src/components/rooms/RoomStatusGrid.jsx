import { useState } from 'react'
import { STATUS } from '../../utils/status'

const TILE = {
  available: 'border-forest/30 bg-forest/10 text-forest-900',
  reserved: 'border-gold/60 bg-gold-soft text-wood',
  occupied: 'border-forest bg-forest text-warm',
  cleaning: 'border-wood/30 bg-wood-soft text-wood',
  maintenance: 'border-red-200 bg-red-50 text-red-800',
}

// Sơ đồ phòng theo trạng thái, có lọc nhanh bằng các nút ở trên
export default function RoomStatusGrid({ rooms }) {
  const [filter, setFilter] = useState('all')
  const order = Object.keys(STATUS.room)
  const shown = filter === 'all' ? rooms : rooms.filter((r) => r.status === filter)

  const chip = (key, label, count) => (
    <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}
      className={`rounded-full border px-3 py-1 text-xs transition-colors ${filter === key
        ? 'border-forest bg-forest text-warm' : 'border-wood/20 text-wood hover:bg-wood-soft'}`}>
      {label} ({count})
    </button>
  )

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap gap-2">
        {chip('all', 'Tất cả', rooms.length)}
        {order.map((s) => chip(s, STATUS.room[s][0], rooms.filter((r) => r.status === s).length))}
      </div>
      {shown.length === 0
        ? <p className="py-6 text-center text-sm text-wood">Không có phòng nào ở trạng thái này.</p>
        : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
            {shown.map((r) => (
              <li key={r.id} title={r.name} className={`rounded-lg border px-3 py-2 ${TILE[r.status]}`}>
                <p className="font-display text-base font-semibold leading-tight">{r.code}</p>
                <p className="truncate text-xs opacity-80">{STATUS.room[r.status]?.[0] ?? r.status}</p>
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}
