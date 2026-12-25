import { CalendarDays, Moon, Users } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'
import { formatVND, formatDate } from '../../utils/format'
import { nightsBetween } from '../../utils/dates'

// Thông tin tóm tắt một lượt đặt phòng
export default function StayCard({ stay, actions, children, highlight = false }) {
  const nights = nightsBetween(stay.check_in, stay.check_out)
  return (
    <article className={`card space-y-4 p-5 ${highlight ? 'border-gold/60 bg-gradient-to-br from-warm to-gold-soft/40' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-wood/70">Mã đặt phòng {stay.code}</p>
          <h3 className="text-xl font-semibold text-forest">{stay.rooms || 'Phòng'}</h3>
        </div>
        <StatusBadge kind="booking" value={stay.status} />
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="flex items-center gap-1 text-wood/70"><CalendarDays className="h-3.5 w-3.5" />Nhận phòng</dt><dd className="font-medium">{formatDate(stay.check_in)}</dd></div>
        <div><dt className="flex items-center gap-1 text-wood/70"><CalendarDays className="h-3.5 w-3.5" />Trả phòng</dt><dd className="font-medium">{formatDate(stay.check_out)}</dd></div>
        <div><dt className="flex items-center gap-1 text-wood/70"><Moon className="h-3.5 w-3.5" />Số đêm</dt><dd className="font-medium">{nights} đêm</dd></div>
        <div><dt className="flex items-center gap-1 text-wood/70"><Users className="h-3.5 w-3.5" />Tạm tính</dt><dd className="font-medium text-forest">{formatVND(stay.total)}</dd></div>
      </dl>
      {children}
      {actions && <div className="flex flex-wrap gap-2 border-t border-wood/10 pt-3">{actions}</div>}
    </article>
  )
}
