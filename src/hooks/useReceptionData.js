import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../services/supabase'
import { todayISO } from '../utils/dates'

const BOOKING_SELECT =
  'id, code, status, source, check_in, check_out, guests, notes, total_estimated, created_at, ' +
  'customers(full_name, phone), booking_details(room_id, rooms(code, name))'

const REQUEST_SELECT =
  'id, request_type, department, description, status, requested_at, rooms(code, name), ' +
  'service_details(quantity, note, services(name))'

const REFRESH_MS = 60000

export function useReceptionData() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const hasData = useRef(false)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!isSupabaseConfigured) {
      setError('Trang này cần kết nối Supabase thật. Hãy tạo file .env với VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.')
      setLoading(false)
      return
    }
    if (silent && hasData.current) setRefreshing(true)
    else { setLoading(true); setError('') }

    try {
      const today = todayISO()
      const results = await Promise.all([
        supabase.from('rooms').select('id, code, name, status').order('code'),
        // Mọi yêu cầu đặt phòng đang chờ xác nhận (online + tại quầy), sắp tới trước
        supabase.from('bookings').select(BOOKING_SELECT).eq('status', 'pending')
          .order('check_in', { ascending: true }).limit(50),
        // Khách đến hôm nay: chưa nhận phòng
        supabase.from('bookings').select(BOOKING_SELECT).eq('check_in', today)
          .in('status', ['pending', 'confirmed']).order('created_at', { ascending: true }),
        // Khách đi hôm nay: đang ở và tới hạn (gồm cả quá hạn chưa trả phòng)
        supabase.from('bookings').select(BOOKING_SELECT).eq('status', 'checked_in')
          .lte('check_out', today).order('check_out', { ascending: true }),
        supabase.from('service_requests').select(REQUEST_SELECT).eq('status', 'pending')
          .order('requested_at', { ascending: false }).limit(20),
        supabase.from('room_cleaning').select('id, notes, updated_at, rooms(code, name)')
          .eq('status', 'awaiting_inspection').order('updated_at', { ascending: true }),
      ])
      const failed = results.find((r) => r.error)
      if (failed) throw failed.error
      const [rooms, pending, arrivals, departures, requests, inspections] = results.map((r) => r.data)

      const count = (s) => rooms.filter((r) => r.status === s).length
      setData({
        today,
        rooms, pending, arrivals, departures, requests, inspections,
        stats: {
          available: count('available'), occupied: count('occupied'), cleaning: count('cleaning'),
          reserved: count('reserved'), maintenance: count('maintenance'),
        },
      })
      hasData.current = true
      setError('')
    } catch (e) {
      console.error('Lỗi tải dashboard lễ tân:', e)
      // Làm mới ngầm thất bại thì giữ nguyên dữ liệu cũ, không làm hỏng màn hình
      if (!silent || !hasData.current) {
        setError(navigator.onLine
          ? 'Không tải được dữ liệu. Kiểm tra bảng trong Supabase và quyền truy cập (RLS).'
          : 'Mất kết nối mạng. Kiểm tra internet rồi thử lại.')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Tự làm mới mỗi phút và khi quay lại tab
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') load({ silent: true }) }
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [load])

  return { data, loading, refreshing, error, reload: load }
}
