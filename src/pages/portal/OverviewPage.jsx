import { Link } from 'react-router-dom'
import { BedDouble, CalendarCheck, ConciergeBell, Receipt, Utensils, SprayCan, PhoneCall, LogOut } from 'lucide-react'
import MonthCalendar from '../../components/portal/MonthCalendar'
import StayCard from '../../components/portal/StayCard'
import StatusBadge from '../../components/common/StatusBadge'
import { useAuth } from '../../contexts/AuthContext'
import { usePortal } from '../../contexts/PortalContext'
import { formatVND, formatDate } from '../../utils/format'
import { nightsBetween, todayISO } from '../../utils/dates'

function Stat({ icon: Icon, label, value, to }) {
  const body = (
    <div className="card flex items-center gap-3 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-soft text-wood"><Icon className="h-5 w-5" /></span>
      <div className="min-w-0"><p className="text-xs text-wood/70">{label}</p><p className="truncate text-lg font-semibold text-forest">{value}</p></div>
    </div>
  )
  return to ? <Link to={to} className="block transition-transform hover:-translate-y-0.5">{body}</Link> : body
}

function daysUntil(iso) {
  return Math.max(0, nightsBetween(todayISO(), iso))
}

export default function OverviewPage() {
  const { profile } = useAuth()
  const { stays, current, upcoming, balance, call, loading } = usePortal()
  const done = stays.filter((s) => s.status === 'checked_out')
  const nightsStayed = done.reduce((n, s) => n + nightsBetween(s.check_in, s.check_out), 0)
  const requests = current?.requests || []
  const quick = (kind, ok) => call('my_request', { p_booking: current.id, p_kind: kind }, ok)
  const firstName = profile.full_name?.trim().split(' ').pop()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-forest">Xin chào, {firstName}</h1>
        <p className="text-wood">{current ? 'Chúc bạn một kỳ nghỉ thật thoải mái tại Hội An.' : 'Đây là tổng quan các đặt phòng và lịch lưu trú của bạn.'}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={BedDouble} label="Đang lưu trú" value={current ? current.rooms : 'Chưa có'} />
        <Stat icon={CalendarCheck} label="Đặt phòng sắp tới" value={`${upcoming.length} lượt`} to="/account/bookings" />
        <Stat icon={Receipt} label="Cần thanh toán" value={formatVND(balance)} to="/account/bookings?tab=invoices" />
        <Stat icon={ConciergeBell} label="Tổng đêm đã ở" value={`${nightsStayed} đêm`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {loading && <p className="text-wood">Đang tải…</p>}

          {current && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-forest">Phòng của bạn</h2>
              <StayCard stay={current} highlight
                actions={<>
                  <Link to="/account/services" className="btn-primary"><Utensils className="h-4 w-4" />Gọi món</Link>
                  <Link to="/account/services?tab=room" className="btn-gold"><SprayCan className="h-4 w-4" />Yêu cầu dọn phòng</Link>
                  <button className="btn-ghost" onClick={() => quick('reception', 'Đã gọi lễ tân, vui lòng đợi trong giây lát.')}><PhoneCall className="h-4 w-4" />Gọi lễ tân</button>
                  <Link to="/account/checkout" className="btn-ghost"><LogOut className="h-4 w-4" />Trả phòng</Link>
                </>}>
                <p className="text-sm text-wood">Còn {daysUntil(current.check_out)} đêm nữa đến ngày trả phòng ({formatDate(current.check_out)}).</p>
              </StayCard>
            </section>
          )}

          {upcoming.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-forest">Đặt phòng sắp tới</h2>
              {upcoming.map((s) => (
                <StayCard key={s.id} stay={s} highlight={!current && s === upcoming[0]}
                  actions={<Link to="/account/bookings?tab=mine" className="btn-ghost">Xem chi tiết</Link>}>
                  <p className="text-sm text-wood">{s.check_in === todayISO() ? 'Nhận phòng hôm nay.' : `Còn ${daysUntil(s.check_in)} ngày đến ngày nhận phòng.`}</p>
                </StayCard>
              ))}
            </section>
          )}

          {!current && !upcoming.length && !loading && (
            <section className="card flex flex-col items-center gap-3 p-10 text-center">
              <BedDouble className="h-10 w-10 text-gold" />
              <h2 className="text-xl font-semibold text-forest">Bạn chưa có đặt phòng nào</h2>
              <p className="max-w-sm text-sm text-wood">Chọn ngày trên lịch để xem phòng còn trống và đặt phòng chỉ trong vài bước.</p>
              <Link to="/account/bookings" className="btn-primary">Đặt phòng ngay</Link>
            </section>
          )}

          {current && (
            <section className="card space-y-3 p-5">
              <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-forest">Yêu cầu & đơn món gần đây</h2><Link to="/account/services" className="text-sm text-forest underline">Đặt thêm</Link></div>
              {!requests.length && <p className="text-sm text-wood">Chưa có yêu cầu nào trong kỳ lưu trú này.</p>}
              <ul className="divide-y divide-wood/10">
                {requests.slice(0, 5).map((q) => (
                  <li key={q.id} className="space-y-1 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2"><span>{q.note}</span><StatusBadge kind="request" value={q.status} /></div>
                    {q.items?.map((i, k) => <p key={k} className="flex items-center justify-between text-wood"><span>{i.name} × {i.qty}</span><StatusBadge kind="kitchen" value={i.progress} /></p>)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-semibold text-forest">Lịch của bạn</h2>
            <MonthCalendar stays={stays} />
          </section>
          <Link to="/account/bookings" className="btn-gold w-full">Đặt phòng mới</Link>
        </aside>
      </div>
    </div>
  )
}
