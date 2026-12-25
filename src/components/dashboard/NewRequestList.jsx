import { BellRing } from 'lucide-react'
import EmptyState from '../common/EmptyState'
import { REQUEST_TYPE_LABELS } from '../../utils/status'
import { timeAgo } from '../../utils/dates'

const summary = (r) => {
  const items = (r.service_details || []).map((d) => `${d.quantity} ${d.services?.name || 'món'}`).join(', ')
  return items || r.description || 'Không có mô tả'
}

// Yêu cầu dịch vụ mới (status = pending) của khách
export default function NewRequestList({ requests }) {
  if (!requests.length) return <EmptyState icon={BellRing} title="Chưa có yêu cầu dịch vụ mới" />
  return (
    <ul className="divide-y divide-wood/10">
      {requests.map((r) => (
        <li key={r.id} className="px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="font-medium text-forest-900">{r.rooms?.code ? `Phòng ${r.rooms.code}` : 'Chưa gắn phòng'}</span>
            <span className="rounded-full bg-wood/10 px-2 py-0.5 text-xs text-wood">{REQUEST_TYPE_LABELS[r.request_type] || r.request_type}</span>
            <span className="ml-auto text-xs text-wood/70">{timeAgo(r.requested_at)}</span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm text-wood">{summary(r)}</p>
        </li>
      ))}
    </ul>
  )
}
