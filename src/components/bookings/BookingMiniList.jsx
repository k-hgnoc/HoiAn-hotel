import StatusBadge from '../common/StatusBadge'
import EmptyState from '../common/EmptyState'
import { formatDate } from '../../utils/format'
import { roomCodes } from './PendingBookingList'

// Danh sách gọn cho khách đến / khách đi trong ngày
export default function BookingMiniList({ items, today, emptyTitle, overdueField }) {
  if (!items.length) return <EmptyState title={emptyTitle} />
  return (
    <ul className="divide-y divide-wood/10">
      {items.map((b) => {
        const overdue = overdueField && b[overdueField] < today
        return (
          <li key={b.id} className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-9 min-w-[3rem] items-center justify-center rounded-lg bg-forest/10 px-2 font-display text-sm font-semibold text-forest">
              {roomCodes(b)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-forest-900">{b.customers?.full_name || '—'}</p>
              <p className="text-xs text-wood">
                {b.guests} khách{overdue && <span className="text-red-700"> – quá hạn từ {formatDate(b[overdueField])}</span>}
              </p>
            </div>
            <StatusBadge kind="booking" value={b.status} />
          </li>
        )
      })}
    </ul>
  )
}
