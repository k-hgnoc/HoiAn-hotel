import { useCallback, useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../services/supabase'
import { DEMO_DASHBOARD } from '../utils/demoData'

const ROOM_LABELS = { occupied: 'Đang ở', available: 'Trống', cleaning: 'Cần vệ sinh', reserved: 'Đã đặt', maintenance: 'Bảo trì' }

export function useDashboardData() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    if (!isSupabaseConfigured) { setData(DEMO_DASHBOARD); setLoading(false); return }
    try {
      const now = new Date()
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
      const since = new Date(Math.min(monthStart, new Date(dayStart.getTime() - 13 * 864e5)))

      const [rooms, bookings, payments, tasks] = await Promise.all([
        supabase.from('rooms').select('status'),
        supabase.from('bookings')
          .select('id, code, status, check_in, guests, created_at, customers(full_name), booking_details(rooms(code))')
          .order('created_at', { ascending: false }).limit(100),
        supabase.from('payments').select('amount, paid_at').gte('paid_at', since.toISOString()),
        supabase.from('tasks').select('id, title, priority, status').in('status', ['pending', 'in_progress']).order('created_at', { ascending: false }).limit(6),
      ])
      const failed = [rooms, bookings, payments, tasks].find((r) => r.error)
      if (failed) throw failed.error

      const count = (s) => rooms.data.filter((r) => r.status === s).length
      const sumFrom = (from) => payments.data.filter((p) => new Date(p.paid_at) >= from).reduce((a, p) => a + Number(p.amount), 0)

      const series = Array.from({ length: 14 }, (_, i) => {
        const d = new Date(dayStart.getTime() - (13 - i) * 864e5)
        const next = new Date(d.getTime() + 864e5)
        return {
          date: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
          revenue: payments.data.filter((p) => { const t = new Date(p.paid_at); return t >= d && t < next }).reduce((a, p) => a + Number(p.amount), 0),
        }
      })

      setData({
        stats: {
          totalRooms: rooms.data.length, occupied: count('occupied'), available: count('available'),
          cleaning: count('cleaning'), reserved: count('reserved'), maintenance: count('maintenance'),
          guests: bookings.data.filter((b) => b.status === 'checked_in').reduce((a, b) => a + (b.guests || 0), 0),
          bookingsToday: bookings.data.filter((b) => new Date(b.created_at) >= dayStart).length,
          revenueToday: sumFrom(dayStart), revenueMonth: sumFrom(monthStart),
        },
        revenueSeries: series,
        roomStatus: Object.keys(ROOM_LABELS).map((k) => ({ name: ROOM_LABELS[k], value: count(k) })).filter((x) => x.value > 0),
        recentBookings: bookings.data.slice(0, 6).map((b) => ({
          id: b.id, code: b.code, guest: b.customers?.full_name || '—',
          room: b.booking_details?.map((d) => d.rooms?.code).filter(Boolean).join(', ') || '—',
          checkIn: b.check_in, status: b.status,
        })),
        pendingTasks: tasks.data,
      })
    } catch (e) {
      setError(navigator.onLine ? 'Không tải được dữ liệu. Kiểm tra bảng trong Supabase và quyền truy cập (RLS).' : 'Mất kết nối mạng. Kiểm tra internet rồi thử lại.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  return { data, loading, error, reload: load }
}
