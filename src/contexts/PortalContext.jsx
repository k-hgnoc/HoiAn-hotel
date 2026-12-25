import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useToast } from '../components/common/Toast'
import { supabase } from '../services/supabase'
import { friendlyError } from '../utils/errors'

const PortalContext = createContext(null)

// Dữ liệu dùng chung cho mọi trang trong cổng khách hàng: đặt phòng, yêu cầu, dịch vụ, hóa đơn
export function PortalProvider({ children }) {
  const toast = useToast()
  const [stays, setStays] = useState([])
  const [services, setServices] = useState([])
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.rpc('my_stays'),
      supabase.from('services').select('*').eq('is_active', true).order('category').order('name'),
      supabase.rpc('my_payments'),
    ])
    if (a.error || b.error) toast.error(friendlyError(a.error || b.error))
    else { setStays(a.data || []); setServices(b.data || []) }
    if (!c.error) setInvoices(c.data || [])
    setLoading(false)
  }, [toast])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000) // cập nhật tiến trình món / yêu cầu
    return () => clearInterval(t)
  }, [load])

  // Gọi RPC, báo kết quả, tải lại dữ liệu. Trả về true/false.
  const call = useCallback(async (fn, args, message = 'Đã gửi.') => {
    const { error } = await supabase.rpc(fn, args)
    if (error) { toast.error(friendlyError(error)); return false }
    if (message) toast.success(message)
    load()
    return true
  }, [toast, load])

  const value = useMemo(() => {
    const current = stays.find((s) => s.status === 'checked_in') || null
    const upcoming = stays.filter((s) => ['pending', 'confirmed'].includes(s.status)).sort((a, b) => a.check_in.localeCompare(b.check_in))
    const balance = invoices.filter((i) => i.status !== 'cancelled').reduce((sum, i) => sum + Number(i.balance || 0), 0)
    return { stays, services, invoices, loading, load, call, current, upcoming, balance }
  }, [stays, services, invoices, loading, load, call])

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>
}

export const usePortal = () => useContext(PortalContext)
