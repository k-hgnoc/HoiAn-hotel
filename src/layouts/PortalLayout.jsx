import { Link, NavLink, Navigate, Outlet } from 'react-router-dom'
import { CalendarDays, ConciergeBell, DoorOpen, LayoutDashboard, LogOut, UserRound } from 'lucide-react'
import Lantern from '../components/common/Lantern'
import ScrollToTop from '../components/common/ScrollToTop'
import { useAuth } from '../contexts/AuthContext'
import { PortalProvider } from '../contexts/PortalContext'
import { supabase } from '../services/supabase'
import { ROLE_HOME } from '../utils/roles'
import NoticeBar from '../components/public/NoticeBar'
import { HOTEL } from '../utils/hotelInfo'
import PublicLayout from './PublicLayout'
import AuthForm from '../pages/portal/AuthForm'
import ConciergeWidget from '../components/concierge/ConciergeWidget'

const NAV = [
  { to: '/account', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/account/bookings', label: 'Lịch đặt phòng', icon: CalendarDays },
  { to: '/account/services', label: 'Dịch vụ', icon: ConciergeBell },
  { to: '/account/checkout', label: 'Trả phòng', icon: DoorOpen },
  { to: '/account/profile', label: 'Cá nhân', icon: UserRound },
]

function Avatar({ profile, size = 'h-8 w-8' }) {
  const src = profile.avatar?.[0]
  return src
    ? <img src={src} alt="" className={`${size} rounded-full object-cover`} />
    : <span className={`${size} flex items-center justify-center rounded-full bg-gold-soft text-sm font-semibold text-wood`}>{profile.full_name?.trim()?.[0]?.toUpperCase() || '?'}</span>
}

function PortalShell() {
  const { profile, signOut } = useAuth()
  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <ScrollToTop />
      <NoticeBar />
      <header className="sticky top-0 z-40 border-b border-wood/10 bg-warm/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2" title="Về trang chủ khách sạn">
            <Lantern size={16} /><span className="hidden font-display text-lg font-semibold leading-none text-forest sm:inline">{HOTEL.name}</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-7 md:flex" aria-label="Điều hướng tài khoản">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className="nav-link">{n.label}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/account/profile" className="flex items-center gap-2" title="Trang cá nhân">
              <Avatar profile={profile} /><span className="hidden max-w-[10rem] truncate text-sm font-medium text-forest sm:inline">{profile.full_name}</span>
            </Link>
            <button onClick={signOut} className="btn-ghost px-3" aria-label="Đăng xuất"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Đăng xuất</span></button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-8 md:pb-12"><Outlet /></main>
      {/* Thanh điều hướng dưới cùng trên điện thoại */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-wood/10 bg-warm md:hidden" aria-label="Điều hướng tài khoản">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'font-semibold text-forest' : 'text-wood'}`}>
            <Icon className="h-5 w-5" />{label}
          </NavLink>
        ))}
      </nav>
      <ConciergeWidget raised />
    </div>
  )
}

// Cổng chặn: chưa đăng nhập → form đăng nhập/đăng ký; nhân viên → về trang của họ; khách → cổng khách hàng
export default function PortalLayout() {
  const { profile, role, loading } = useAuth()
  if (!supabase) return <PublicLayout><p className="p-12 text-center text-wood">Cần cấu hình Supabase để dùng tài khoản khách hàng.</p></PublicLayout>
  if (loading) return <PublicLayout><p className="p-12 text-center text-wood">Đang tải…</p></PublicLayout>
  if (!profile) return <PublicLayout><AuthForm /></PublicLayout>
  if (role !== 'customer') return <Navigate to={ROLE_HOME[role]} replace />
  return <PortalProvider><PortalShell /></PortalProvider>
}
