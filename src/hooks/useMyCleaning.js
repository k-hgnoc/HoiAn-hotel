import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'
import { startOfToday } from '../utils/dates'

const SELECT = 'id, room_id, booking_id, status, notes, assigned_at, completed_at, rooms(code, name, status)'
const ORDER = { in_progress: 0, pending: 1, awaiting_inspection: 2 }
const REFRESH_MS = 60000

export function useMyCleaning() {
  const { profile } = useAuth()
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
    if (!profile?.id) return
    if (silent && hasData.current) setRefreshing(true)
    else { setLoading(true); setError('') }

    try {
      const mine = () => supabase.from('room_cleaning').select(SELECT).eq('assigned_to', profile.id)
      const results = await Promise.all([
        mine().in('status', ['pending', 'in_progress', 'awaiting_inspection']),
        mine().eq('status', 'cleaned').order('completed_at', { ascending: false }).limit(30),
        supabase.from('rooms').select('id, code, name').order('code'),
      ])
      const failed = results.find((r) => r.error)
      if (failed) throw failed.error
      const [activeRaw, history, rooms] = results.map((r) => r.data)

      const active = [...activeRaw].sort((a, b) =>
        (ORDER[a.status] - ORDER[b.status]) || (new Date(a.assigned_at) - new Date(b.assigned_at)))
      const since = startOfToday()
      setData({
        active, history, rooms,
        stats: {
          pending: active.filter((t) => t.status === 'pending').length,
          inProgress: active.filter((t) => t.status === 'in_progress').length,
          awaiting: active.filter((t) => t.status === 'awaiting_inspection').length,
          doneToday: history.filter((t) => t.completed_at && new Date(t.completed_at) >= since).length,
        },
      })
      hasData.current = true
      setError('')
    } catch (e) {
      console.error('Lỗi tải công việc vệ sinh:', e)
      if (!silent || !hasData.current) {
        setError(navigator.onLine
          ? 'Không tải được công việc. Kiểm tra bảng trong Supabase và quyền truy cập (RLS).'
          : 'Mất kết nối mạng. Kiểm tra internet rồi thử lại.')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [profile?.id])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') load({ silent: true }) }
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [load])

  return { data, loading, refreshing, error, reload: load }
}
