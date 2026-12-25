import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useToast } from '../../components/common/Toast'
import Lantern from '../../components/common/Lantern'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../services/supabase'
import { HOTEL } from '../../utils/hotelInfo'
import { passwordProblem } from '../../utils/security'

export default function AuthForm() {
  const { signIn } = useAuth()
  const toast = useToast()
  const [params] = useSearchParams()
  const [signup, setSignup] = useState(params.get('mode') === 'register')
  const [busy, setBusy] = useState(false)
  const [v, setV] = useState({ email: '', password: '', full_name: '', phone: '' })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (!signup) return await signIn(v.email, v.password)
      const weak = passwordProblem(v.password)
      if (weak) throw new Error(weak)
      const { data, error } = await supabase.auth.signUp({
        email: v.email, password: v.password,
        options: { data: { account_type: 'customer', full_name: v.full_name, phone: v.phone } },
      })
      if (error) throw error
      if (!data.session) toast.info('Kiểm tra email để xác nhận tài khoản rồi đăng nhập.')
    } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }
  const input = (k, label, type = 'text', extra = {}) => (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-forest-900">{label}</span>
      <input className="input" type={type} required minLength={k === 'password' ? 6 : 2} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...extra} />
    </label>
  )

  return (
    <div className="grid min-h-[calc(100vh-4rem)] md:grid-cols-2">
      <aside className="relative hidden flex-col justify-end overflow-hidden bg-forest-900 p-12 text-ivory md:flex">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(213,172,85,.28),transparent_60%)]" />
        <div className="pointer-events-none absolute left-10 top-0 flex gap-6" aria-hidden="true"><Lantern size={40} className="-translate-y-6" /><Lantern size={56} color="#C9573C" /><Lantern size={36} className="-translate-y-8" /></div>
        <div className="relative space-y-3">
          <h2 className="text-3xl font-semibold text-warm">{HOTEL.tagline}</h2>
          <ul className="space-y-1 text-ivory/80">
            <li>• Đặt phòng và xem lịch lưu trú của bạn</li><li>• Gọi món, yêu cầu dọn phòng ngay trong phòng</li><li>• Theo dõi hóa đơn và thanh toán dễ dàng</li>
          </ul>
        </div>
      </aside>
      <div className="flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <div>
            <h1 className="text-3xl font-semibold text-forest">{signup ? 'Tạo tài khoản' : 'Chào mừng trở lại'}</h1>
            <p className="mt-1 text-sm text-wood">{signup ? 'Đăng ký để đặt phòng và sử dụng dịch vụ.' : 'Đăng nhập để quản lý đặt phòng của bạn.'}</p>
          </div>
          {signup && <>{input('full_name', 'Họ tên')}{input('phone', 'Số điện thoại', 'tel')}</>}
          {input('email', 'Email', 'email', { autoComplete: 'email' })}
          {input('password', 'Mật khẩu (tối thiểu 8 ký tự, có chữ và số)', 'password', { autoComplete: signup ? 'new-password' : 'current-password' })}
          <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Đang xử lý…' : signup ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
          <p className="text-center text-sm text-wood">
            {signup ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <button type="button" className="font-medium text-forest underline" onClick={() => setSignup(!signup)}>{signup ? 'Đăng nhập' : 'Đăng ký ngay'}</button>
          </p>
          <p className="text-center text-xs text-wood/70"><Link to="/" className="hover:underline">← Về trang chủ</Link></p>
        </form>
      </div>
    </div>
  )
}
