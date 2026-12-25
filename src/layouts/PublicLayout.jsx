import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { LogIn, Mail, MapPin, Menu, Phone, UserRound, X } from 'lucide-react'
import Lantern from '../components/common/Lantern'
import ScrollToTop from '../components/common/ScrollToTop'
import { useAuth } from '../contexts/AuthContext'
import NoticeBar from '../components/public/NoticeBar'
import { useSite } from '../hooks/useSite'
import { HOTEL } from '../utils/hotelInfo'
import ConciergeWidget from '../components/concierge/ConciergeWidget'

const NAV = [
  { to: '/', label: 'Tổng quan', end: true },
  { to: '/rooms', label: 'Phòng' },
  { to: '/services', label: 'Dịch vụ' },
]

function AccountButtons({ onClick }) {
  const { profile, role } = useAuth()
  if (profile) {
    const to = role === 'customer' ? '/account' : '/admin'
    return <Link to={to} onClick={onClick} className="btn-primary"><UserRound className="h-4 w-4" />{role === 'customer' ? 'Tài khoản của tôi' : 'Trang quản trị'}</Link>
  }
  return (
    <>
      <Link to="/login" onClick={onClick} className="text-sm text-wood hover:text-forest">Nhân viên</Link>
      <Link to="/account" onClick={onClick} className="btn-ghost"><LogIn className="h-4 w-4" />Đăng nhập</Link>
      <Link to="/account?mode=register" onClick={onClick} className="btn-gold">Đăng ký</Link>
    </>
  )
}

export default function PublicLayout({ children }) {
  const [open, setOpen] = useState(false)
  const site = useSite()
  return (
    <div className="flex min-h-screen flex-col bg-warm">
      <ScrollToTop />
      <NoticeBar />
      <header className="sticky top-0 z-40 border-b border-wood/10 bg-warm/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <Lantern size={16} />
            <span className="font-display text-lg font-semibold leading-none text-forest">{HOTEL.name}</span>
          </Link>
          <nav className="ml-6 hidden items-center gap-7 md:flex" aria-label="Điều hướng chính">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className="nav-link">{n.label}</NavLink>)}
          </nav>
          <div className="ml-auto hidden items-center gap-3 md:flex"><AccountButtons /></div>
          <button className="ml-auto text-forest md:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <div className="space-y-1 border-t border-wood/10 bg-warm px-4 pb-4 pt-2 md:hidden">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
              className={({ isActive }) => `block rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-forest/10 text-forest' : 'text-wood'}`}>{n.label}</NavLink>)}
            <div className="flex flex-wrap items-center gap-2 pt-3"><AccountButtons onClick={() => setOpen(false)} /></div>
          </div>
        )}
      </header>
      <main className="flex-1">{children ?? <Outlet />}</main>
      <footer className="mt-16 bg-forest-900 text-ivory/80">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2"><Lantern size={14} /><span className="font-display text-lg font-semibold text-warm">{HOTEL.name}</span></div>
            <p className="text-sm">{HOTEL.tagline}. Truyền thống trong từng trải nghiệm.</p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-warm">Khám phá</p>
            {NAV.map((n) => <Link key={n.to} to={n.to} className="block hover:text-gold">{n.label}</Link>)}
            <Link to="/account" className="block hover:text-gold">Tài khoản khách hàng</Link>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold text-warm">Liên hệ</p>
            <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />{site.address}</p>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-gold" />{site.phone}</p>
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-gold" />{site.email}</p>
          </div>
        </div>
        <div className="border-t border-ivory/10 py-4 text-center text-xs text-ivory/50">© {new Date().getFullYear()} {HOTEL.name}</div>
      </footer>
      <ConciergeWidget />
    </div>
  )
}
