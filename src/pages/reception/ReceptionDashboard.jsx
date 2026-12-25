import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck, DoorClosed, DoorOpen, Inbox, LogIn, LogOut, RefreshCw, SprayCan } from 'lucide-react'
import { useReceptionData } from '../../hooks/useReceptionData'
import { confirmBooking, rejectBooking } from '../../services/bookingService'
import { setCleaningStatus } from '../../services/cleaningService'
import { friendlyError } from '../../utils/errors'
import { timeAgo } from '../../utils/dates'
import PageHeader from '../../components/common/PageHeader'
import Spinner from '../../components/common/Spinner'
import ErrorState from '../../components/common/ErrorState'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import { useToast } from '../../components/common/Toast'
import StatCard from '../../components/dashboard/StatCard'
import Panel from '../../components/dashboard/Panel'
import NewRequestList from '../../components/dashboard/NewRequestList'
import PendingBookingList from '../../components/bookings/PendingBookingList'
import BookingMiniList from '../../components/bookings/BookingMiniList'
import RoomStatusGrid from '../../components/rooms/RoomStatusGrid'

export default function ReceptionDashboard() {
  const { data, loading, refreshing, error, reload } = useReceptionData()
  const toast = useToast()
  const [busyId, setBusyId] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')

  if (loading) return <Spinner />
  if (error && !data) return <ErrorState message={error} onRetry={() => reload()} />

  const { stats, today } = data

  async function run(id, action, successMessage) {
    setBusyId(id)
    try {
      await action()
      toast.success(successMessage)
      return true
    } catch (e) {
      console.error(e)
      toast.error(friendlyError(e))
      return false
    } finally {
      setBusyId(null)
      reload({ silent: true })
    }
  }

  const handleConfirm = (b) => run(b.id, () => confirmBooking(b.id), `Đã xác nhận đặt phòng ${b.code}`)

  async function handleReject() {
    const b = rejecting
    const ok = await run(b.id, () => rejectBooking(b, reason), `Đã từ chối đặt phòng ${b.code}`)
    if (ok) { setRejecting(null); setReason('') }
  }

  const handleApprove = (t) =>
    run(t.id, () => setCleaningStatus(t.id, 'cleaned'), `Phòng ${t.rooms?.code} đã sẵn sàng đón khách`)

  return (
    <div className="space-y-6">
      <PageHeader title="Quầy lễ tân"
        subtitle={new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
        actions={(
          <button className="btn-ghost" onClick={() => reload({ silent: true })} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        )} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard icon={DoorOpen} label="Phòng trống" value={stats.available} tone="gold" />
        <StatCard icon={DoorClosed} label="Đang có khách" value={stats.occupied} />
        <StatCard icon={SprayCan} label="Cần vệ sinh" value={stats.cleaning} tone="wood" />
        <StatCard icon={LogIn} label="Khách đến hôm nay" value={data.arrivals.length} />
        <StatCard icon={LogOut} label="Khách đi hôm nay" value={data.departures.length} tone="wood" />
        <StatCard icon={Inbox} label="Chờ xác nhận" value={data.pending.length} tone="gold" />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Yêu cầu đặt phòng chờ xác nhận" count={data.pending.length}>
          <PendingBookingList bookings={data.pending} busyId={busyId}
            onConfirm={handleConfirm} onReject={(b) => { setReason(''); setRejecting(b) }} />
        </Panel>

        <div className="space-y-4">
          <Panel title="Khách đến hôm nay" count={data.arrivals.length}>
            <BookingMiniList items={data.arrivals} today={today} emptyTitle="Hôm nay chưa có khách đến" />
          </Panel>
          <Panel title="Khách đi hôm nay" count={data.departures.length}>
            <BookingMiniList items={data.departures} today={today} overdueField="check_out" emptyTitle="Hôm nay chưa có khách trả phòng" />
          </Panel>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Sơ đồ phòng" count={data.rooms.length}>
          <RoomStatusGrid rooms={data.rooms} />
        </Panel>

        <div className="space-y-4">
          <Panel title="Yêu cầu dịch vụ mới" count={data.requests.length}
            action={<Link to="/admin/service-requests" className="text-xs text-forest underline">Xem tất cả</Link>}>
            <NewRequestList requests={data.requests} />
          </Panel>

          <Panel title="Phòng chờ kiểm tra" count={data.inspections.length}>
            {data.inspections.length === 0
              ? <EmptyState icon={ClipboardCheck} title="Không có phòng nào chờ kiểm tra" />
              : (
                <ul className="divide-y divide-wood/10">
                  {data.inspections.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-forest-900">Phòng {t.rooms?.code}</p>
                        <p className="truncate text-xs text-wood">{t.notes || `Báo xong ${timeAgo(t.updated_at)}`}</p>
                      </div>
                      <button className="btn-primary" onClick={() => handleApprove(t)} disabled={busyId === t.id}>Duyệt</button>
                    </li>
                  ))}
                </ul>
              )}
          </Panel>
        </div>
      </div>

      <ConfirmDialog open={Boolean(rejecting)} danger busy={busyId === rejecting?.id}
        title={`Từ chối yêu cầu ${rejecting?.code ?? ''}?`}
        message="Đặt phòng sẽ chuyển sang “Đã hủy” và phòng được giải phóng cho khách khác."
        confirmLabel="Từ chối yêu cầu"
        onConfirm={handleReject} onCancel={() => setRejecting(null)}>
        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-forest-900">Lý do (không bắt buộc)</span>
          <textarea className="input min-h-[80px]" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: Hết phòng do bảo trì đột xuất" />
        </label>
      </ConfirmDialog>
    </div>
  )
}
