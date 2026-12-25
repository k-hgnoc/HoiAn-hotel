import { Link, Outlet } from 'react-router-dom'
import Lantern from '../components/common/Lantern'

export default function CustomerLayout() {
  return (
    <div className="min-h-screen bg-warm">
      <header className="border-b border-wood/10 bg-warm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
          <Lantern size={20} />
          <Link to="/" className="font-display text-xl font-semibold text-forest">Hội An Family Hotel</Link>
          <Link to="/account" className="btn-gold ml-auto">Đăng nhập / Đăng ký</Link>
          <Link to="/login" className="btn-ghost">Nhân viên</Link>
        </div>
      </header>
      <Outlet />
      <footer className="mt-16 bg-forest-900 py-8 text-center text-sm text-ivory/70">© Hội An Family Hotel – Truyền thống trong từng trải nghiệm.</footer>
    </div>
  )
}
