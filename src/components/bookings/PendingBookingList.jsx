import { BedDouble, CalendarRange, Check, Inbox, Loader2, Phone, Users, X } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'
import EmptyState from '../common/EmptyState'
import { formatDate, formatVND } from '../../utils/format'
import { nightsBetween, timeAgo } from '../../utils/dates'

export const roomCodes = (b) => b.booking_details?.map((d) => d.rooms?.code).filter(Boolean).join(', ') || '—'

// Danh sách yêu cầu đặt phòng chờ xác nhận, có nút Xác nhận / Từ chối
export default function PendingBookingList({ bookings, busyId, onConfirm, onReject }) {
  if (!bookings.length) {
    return <EmptyState icon={Inbox} title="Không có yêu cầu nào đang chờ" hint="Yêu cầu đặt phòng mới từ website hoặc quầy lễ tân sẽ hiện ở đây." />
  }
  return (
    <ul className="divide-y divide-wood/10">
      {bookings.map((b) => {
        const busy = busyId === b.id
        const nights = nightsBetween(b.check_in, b.check_out)
        return (
          <li key={b.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-forest-900">{b.customers?.full_name || 'Khách chưa có tên'}</span>
                <StatusBadge kind="source" value={b.source} />
                <span className="text-xs text-wood/70">{b.code} · {timeAgo(b.created_at)}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-wood">
                {b.customers?.phone && <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{b.customers.phone}</span>}
                <span className="inline-flex items-center gap-1.5"><BedDouble className="h-3.5 w-3.5" />Phòng {roomCodes(b)}</span>
                <span className="inline-flex items-center gap-1.5"><CalendarRange className="h-3.5 w-3.5" />{formatDate(b.check_in)} – {formatDate(b.check_out)} ({nights} đêm)</span>
                <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{b.guests} khách</span>
              </div>
              {b.notes && <p className="whitespace-pre-line rounded-lg bg-ivory px-3 py-2 text-xs text-wood">{b.notes}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
              <div className="sm:text-right">
                <p className="text-xs text-wood/70">Tạm tính</p>
                <p className="font-display text-lg font-semibold text-forest-900">{formatVND(b.total_estimated)}</p>
              </div>
              <div className="ml-auto flex gap-2 sm:ml-0">
                <button className="btn-ghost" onClick={() => onReject(b)} disabled={busy}><X className="h-4 w-4" /> Từ chối</button>
                <button className="btn-primary" onClick={() => onConfirm(b)} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Xác nhận
                </button>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
