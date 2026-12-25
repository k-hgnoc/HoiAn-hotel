import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut, X } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { menuForRole, ROLE_LABELS } from '../../utils/roles'
import Lantern from './Lantern'
import { supabase } from '../../services/supabase'

export default function Sidebar({ open, onClose }) {
  const { role, signOut } = useAuth()
  const items = menuForRole(role)
  const [waiting, setWaiting] = useState(0)
  const canCheckout = items.some((i) => i.path === 'checkouts')

  // Số yêu cầu trả phòng đang chờ, cập nhật mỗi 15 giây
  useEffect(() => {
    if (!supabase || !canCheckout) return
    const load = async () => {
      const { data } = await supabase.rpc('checkout_list')
      if (data) setWaiting(data.filter((r) => r.status === 'pending').length)
    }
    load()
    const t = setInterval(load, 15000)
    window.addEventListener('checkout-changed', load)
    return () => { clearInterval(t); window.removeEventListener('checkout-changed', load) }
  }, [canCheckout])
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside className={`print:hidden fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-forest-800 text-ivory transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <Lantern size={22} />
          <div className="leading-tight">
            <p className="font-display text-lg font-semibold">Hội An</p>
            <p className="text-xs text-gold">Family Hotel</p>
          </div>
          <button className="ml-auto lg:hidden" onClick={onClose} aria-label="Đóng menu"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {items.map(({ path, label, icon: Icon }) => (
            <NavLink key={path} to={`/admin/${path}`} onClick={onClose}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${isActive ? 'bg-gold text-forest-900 font-medium' : 'text-ivory/80 hover:bg-white/10'}`}>
              <Icon className="h-4 w-4 shrink-0" /> {label}
              {path === 'checkouts' && waiting > 0 && <span className="ml-auto rounded-full bg-red-600 px-2 text-xs text-white" aria-label={`${waiting} yêu cầu đang chờ`}>{waiting}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4">
          <p className="mb-2 text-xs text-ivory/60">{ROLE_LABELS[role]}</p>
          <button onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ivory/80 hover:bg-white/10">
            <LogOut className="h-4 w-4" /> Đăng xuất
          </button>
        </div>
      </aside>
    </>
  )
}
