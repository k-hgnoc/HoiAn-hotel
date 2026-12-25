import { useEffect, useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { formatVND, formatShortVND } from '../../utils/format'
import { run } from './CrudPage'

const PERIODS = { week: 'Tuần', month: 'Tháng', quarter: 'Quý', year: 'Năm' }
const key = (value, p) => {
  const d = new Date(value)
  const y = d.getFullYear(), m = d.getMonth()
  if (p === 'year') return `${y}`
  if (p === 'quarter') return `${y}-Q${Math.floor(m / 3) + 1}`
  if (p === 'month') return `${y}-${String(m + 1).padStart(2, '0')}`
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // thứ Hai đầu tuần
  return d.toLocaleDateString('sv-SE')
}
const group = (rows, label, amount) => {
  const out = {}
  rows.forEach((r) => { const k = label(r); out[k] = (out[k] || 0) + amount(r) })
  return Object.entries(out).map(([name, value]) => ({ name, value }))
}
const byName = (a, b) => a.name.localeCompare(b.name)
const total = (d) => d.reduce((s, x) => s + x.value, 0)

function Chart({ title, data, money = true }) {
  return (
    <section className="card p-5">
      <h2 className="font-semibold text-forest">{title}</h2>
      {money && <p className="text-sm">Tổng: {formatVND(total(data))}</p>}
      {!data.length ? <p className="py-6 text-sm text-wood">Chưa có dữ liệu.</p> : (
        <div className="mt-3 h-60"><ResponsiveContainer><BarChart data={data}>
          <XAxis dataKey="name" /><YAxis tickFormatter={money ? formatShortVND : undefined} />
          <Tooltip formatter={(v) => (money ? formatVND(v) : v)} />
          <Bar dataKey="value" name={title} fill="#D5AC55" />
        </BarChart></ResponsiveContainer></div>
      )}
    </section>
  )
}

export default function ReportsPage() {
  const [period, setPeriod] = useState('month')
  const [data, setData] = useState(null)
  const [error, setError] = useState(supabase ? '' : 'Cần cấu hình Supabase để xem báo cáo.')
  useEffect(() => {
    if (!supabase) return
    // Lấy theo từng trang 1000 dòng để tổng không bị thiếu
    const all = async (table, cols) => {
      const rows = []
      for (let i = 0; ; i += 1000) {
        const page = await run(supabase.from(table).select(cols).order('id').range(i, i + 999))
        rows.push(...page)
        if (page.length < 1000) return rows
      }
    }
    Promise.all([all('payments', 'amount, paid_at'), all('expenses', 'amount, category, spent_on'), all('bookings', 'check_in, guests, status'),
      all('service_details', 'quantity, unit_price, created_at, service:services(name, category), request:service_requests(status)')])
      .then(setData).catch((e) => setError(friendlyError(e)))
  }, [])

  if (!data) return <p className="text-wood">{error || 'Đang tải…'}</p>
  const [payments, expenses, bookings, details] = data
  const food = details.filter((d) => ['food', 'drink'].includes(d.service?.category) && d.request?.status !== 'cancelled')
  const stays = bookings.filter((b) => ['checked_in', 'checked_out', 'confirmed'].includes(b.status))
  const value = (d) => d.quantity * d.unit_price
  const series = (rows, date, amount) => group(rows, (r) => key(r[date], period), amount).sort(byName).slice(-12)

  return (
    <div className="space-y-4">
      <PageHeader title="Báo cáo & phân tích" actions={Object.entries(PERIODS).map(([k, l]) => (
        <button key={k} className={k === period ? 'btn-primary' : 'btn-ghost'} onClick={() => setPeriod(k)}>{l}</button>
      ))} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Chart title="Doanh thu đã thu" data={series(payments, 'paid_at', (p) => Number(p.amount))} />
        <Chart title="Chi phí" data={series(expenses, 'spent_on', (e) => Number(e.amount))} />
        <Chart title="Giá trị đặt món" data={series(food, 'created_at', value)} />
        <Chart title="Món mang lại doanh thu cao nhất" data={group(food, (d) => d.service.name, value).sort((a, b) => b.value - a.value).slice(0, 8)} />
        <Chart title="Chi tiêu tập trung vào đâu" data={group(expenses, (e) => e.category, (e) => Number(e.amount)).sort((a, b) => b.value - a.value)} />
        <Chart money={false} title="Lượt khách theo tháng nhận phòng" data={group(stays, (b) => `T${String(new Date(b.check_in).getMonth() + 1).padStart(2, '0')}`, (b) => b.guests).sort(byName)} />
        <Chart money={false} title="Lượt khách theo thứ nhận phòng" data={[1, 2, 3, 4, 5, 6, 0].map((n) => ({
          name: n ? `T${n + 1}` : 'CN', value: total(stays.filter((b) => new Date(b.check_in).getDay() === n).map((b) => ({ value: b.guests }))) }))} />
      </div>
    </div>
  )
}
