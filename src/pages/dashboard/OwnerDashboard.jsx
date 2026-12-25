import { BedDouble, DoorOpen, DoorClosed, SprayCan, Users, CalendarPlus, Banknote, TrendingUp } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { useDashboardData } from '../../hooks/useDashboardData'
import StatCard from '../../components/dashboard/StatCard'
import Spinner from '../../components/common/Spinner'
import ErrorState from '../../components/common/ErrorState'
import { formatDate, formatShortVND, formatVND } from '../../utils/format'

const PIE_COLORS = ['#526B48', '#D5AC55', '#795640', '#A9B8A1', '#C9B79C']
const BOOKING_STATUS = {
  pending: ['Chờ xác nhận', 'bg-gold-soft text-wood'], confirmed: ['Đã xác nhận', 'bg-forest/10 text-forest'],
  checked_in: ['Đang ở', 'bg-forest text-warm'], checked_out: ['Đã trả phòng', 'bg-wood-soft text-wood'], cancelled: ['Đã hủy', 'bg-red-100 text-red-800'],
}
const PRIORITY = { high: 'Cao', medium: 'Vừa', low: 'Thấp' }

export default function OwnerDashboard() {
  const { data, loading, error, reload } = useDashboardData()
  if (loading) return <Spinner />
  if (error) return <ErrorState message={error} onRetry={reload} />
  const { stats: s } = data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-forest sm:text-3xl">Tổng quan khách sạn</h1>
        <p className="text-sm text-wood">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BedDouble} label="Tổng số phòng" value={s.totalRooms} />
        <StatCard icon={DoorClosed} label="Phòng đang sử dụng" value={s.occupied} />
        <StatCard icon={DoorOpen} label="Phòng trống" value={s.available} tone="gold" />
        <StatCard icon={SprayCan} label="Cần vệ sinh" value={s.cleaning} tone="wood" />
        <StatCard icon={Users} label="Khách hiện tại" value={s.guests} />
        <StatCard icon={CalendarPlus} label="Đặt phòng hôm nay" value={s.bookingsToday} tone="gold" />
        <StatCard icon={Banknote} label="Doanh thu hôm nay" value={formatShortVND(s.revenueToday)} hint={formatVND(s.revenueToday)} />
        <StatCard icon={TrendingUp} label="Doanh thu tháng" value={formatShortVND(s.revenueMonth)} hint={formatVND(s.revenueMonth)} tone="wood" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-lg font-semibold text-forest">Doanh thu 14 ngày gần nhất</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueSeries}>
                <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#526B48" stopOpacity=".35" /><stop offset="1" stopColor="#526B48" stopOpacity="0" /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#795640" strokeOpacity=".12" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#795640' }} />
                <YAxis tickFormatter={formatShortVND} tick={{ fontSize: 11, fill: '#795640' }} width={48} />
                <Tooltip formatter={(v) => formatVND(v)} />
                <Area type="monotone" dataKey="revenue" name="Doanh thu" stroke="#526B48" strokeWidth={2} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold text-forest">Tình trạng phòng</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.roomStatus} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {data.roomStatus.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip /><Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-2">
          <h2 className="p-5 pb-3 text-lg font-semibold text-forest">Đặt phòng gần đây</h2>
          {data.recentBookings.length === 0 ? <p className="p-5 pt-0 text-sm text-wood">Chưa có đặt phòng nào.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory text-wood"><tr>{['Mã', 'Khách', 'Phòng', 'Nhận phòng', 'Trạng thái'].map((h) => <th key={h} className="px-5 py-2 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {data.recentBookings.map((b) => {
                    const [label, cls] = BOOKING_STATUS[b.status] || [b.status, 'bg-wood-soft']
                    return (
                      <tr key={b.id} className="border-t border-wood/10">
                        <td className="px-5 py-3 font-medium">{b.code}</td><td className="px-5 py-3">{b.guest}</td>
                        <td className="px-5 py-3">{b.room}</td><td className="px-5 py-3">{formatDate(b.checkIn)}</td>
                        <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs ${cls}`}>{label}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-semibold text-forest">Công việc đang chờ</h2>
          {data.pendingTasks.length === 0 ? <p className="text-sm text-wood">Không có công việc tồn đọng.</p> : (
            <ul className="space-y-3">
              {data.pendingTasks.map((t) => (
                <li key={t.id} className="flex items-start gap-3 border-b border-wood/10 pb-3 last:border-0">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${t.priority === 'high' ? 'bg-gold' : 'bg-forest/50'}`} />
                  <div className="min-w-0"><p className="text-sm">{t.title}</p><p className="text-xs text-wood">Ưu tiên: {PRIORITY[t.priority] || t.priority}</p></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
