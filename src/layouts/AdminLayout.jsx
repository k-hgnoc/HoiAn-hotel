import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import Sidebar from '../components/common/Sidebar'
import OfflineBanner from '../components/common/OfflineBanner'
import { useAuth } from '../contexts/AuthContext'
import { ROLE_LABELS } from '../utils/roles'

export default function AdminLayout() {
  const [open, setOpen] = useState(false)
  const { profile, isDemo } = useAuth()
  const initial = (profile?.full_name || '?').trim().slice(-1).toUpperCase()
  return (
    <div className="flex min-h-screen bg-ivory">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <header className="print:hidden flex items-center gap-3 border-b border-wood/10 bg-warm px-4 py-3 sm:px-6">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Mở menu"><Menu className="h-6 w-6 text-forest" /></button>
          {isDemo && <span className="rounded-full bg-gold-soft px-3 py-1 text-xs text-wood">Chế độ demo – chưa kết nối Supabase</span>}
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm font-medium">{profile?.full_name}</p>
              <p className="text-xs text-wood">{ROLE_LABELS[profile?.role]}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-forest font-display text-warm">{initial}</div>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  )
}
