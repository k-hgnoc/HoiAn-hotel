import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { ROLE_HOME, ROLE_LABELS } from '../../utils/roles'
import Lantern from '../../components/common/Lantern'

export default function LoginPage() {
  const { profile, signIn, signInDemo, isDemo } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (profile) navigate(ROLE_HOME[profile.role], { replace: true }) }, [profile, navigate])

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || password.length < 6) return setError('Nhập email và mật khẩu (tối thiểu 6 ký tự).')
    setBusy(true); setError('')
    try { await signIn(email.trim(), password) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory p-4">
      <div className="card w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <Lantern size={26} />
          <div><h1 className="text-2xl font-semibold text-forest">Hội An Family Hotel</h1><p className="text-sm text-wood">Cổng quản lý nhân viên</p></div>
        </div>
        {isDemo ? (
          <div>
            <p className="mb-3 rounded-lg bg-gold-soft p-3 text-sm text-wood">Chưa có file .env nên đang ở chế độ demo. Chọn vai trò để xem giao diện:</p>
            <div className="grid gap-2">
              {Object.entries(ROLE_LABELS).map(([r, label]) => (
                <button key={r} className="btn-ghost justify-start" onClick={() => signInDemo(r)}><LogIn className="h-4 w-4" /> {label}</button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div><label className="mb-1 block text-sm">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
            <div><label className="mb-1 block text-sm">Mật khẩu</label><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
