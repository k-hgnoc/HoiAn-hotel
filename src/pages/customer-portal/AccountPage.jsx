import { useCallback, useEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import PaymentsTab from './PaymentsTab'
import HomePage from './HomePage'
import ProfilePage from '../modules/ProfilePage'
import ImageInput from '../../components/common/ImageInput'
import StatusBadge from '../../components/common/StatusBadge'
import { useToast } from '../../components/common/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { passwordProblem } from '../../utils/security'
import { formatVND, formatDate } from '../../utils/format'
import { ROLE_HOME } from '../../utils/roles'

function AuthForm() {
  const { signIn } = useAuth()
  const toast = useToast()
  const [params] = useSearchParams()
  const [signup, setSignup] = useState(params.get('mode') === 'register')
  const [v, setV] = useState({ email: '', password: '', full_name: '', phone: '' })
  const submit = async (e) => {
    e.preventDefault()
    try {
      if (!signup) return await signIn(v.email, v.password)
      const weak = passwordProblem(v.password)
      if (weak) throw new Error(weak)
      const { data, error } = await supabase.auth.signUp({ email: v.email, password: v.password,
        options: { data: { account_type: 'customer', full_name: v.full_name, phone: v.phone } } })
      if (error) throw error
      if (!data.session) toast.info('Kiểm tra email để xác nhận tài khoản rồi đăng nhập.')
    } catch (err) { toast.error(err.message) }
  }
  const input = (k, l, type = 'text') => <input className="input" type={type} placeholder={k === 'password' && signup ? `${l} (tối thiểu 8 ký tự, có chữ và số)` : l} aria-label={l} required minLength={k === 'password' ? 6 : 2} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
  return (
    <form onSubmit={submit} className="card mx-auto my-12 max-w-sm space-y-3 p-6">
      <h1 className="text-2xl font-semibold text-forest">{signup ? 'Đăng ký' : 'Đăng nhập'} khách hàng</h1>
      {signup && <>{input('full_name', 'Họ tên')}{input('phone', 'Số điện thoại', 'tel')}</>}
      {input('email', 'Email', 'email')}{input('password', 'Mật khẩu', 'password')}
      <button className="btn-primary w-full">{signup ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
      <button type="button" className="btn-ghost w-full" onClick={() => setSignup(!signup)}>{signup ? 'Đã có tài khoản' : 'Tạo tài khoản mới'}</button>
    </form>
  )
}

const TABS = ['Đặt phòng', 'Phòng của tôi', 'Thực đơn & dịch vụ', 'Góp ý', 'Hồ sơ', 'Thanh toán & lịch sử']

function Portal() {
  const toast = useToast()
  const [tab, setTab] = useState(TABS[0])
  const [stays, setStays] = useState([])
  const [services, setServices] = useState([])
  const [qty, setQty] = useState({})
  const [text, setText] = useState('')
  const [images, setImages] = useState([])
  const [rating, setRating] = useState(5)
  const [reviewing, setReviewing] = useState(null)

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([supabase.rpc('my_stays'), supabase.from('services').select('*').eq('is_active', true).order('category')])
    if (a.error || b.error) return toast.error(friendlyError(a.error || b.error))
    setStays(a.data); setServices(b.data)
  }, [toast])
  useEffect(() => {
    load()
    const t = setInterval(load, 30000) // cập nhật tiến trình món
    return () => clearInterval(t)
  }, [load, tab])

  const call = async (fn, args, message = 'Đã gửi.') => {
    const { error } = await supabase.rpc(fn, args)
    if (error) { toast.error(friendlyError(error)); return false }
    toast.success(message); load(); return true
  }
  const current = stays.find((s) => s.status === 'checked_in')
  const ask = (kind, extra) => call('my_request', { p_booking: current.id, p_kind: kind, ...extra })
  const closeForm = () => { setText(''); setImages([]); setRating(5); setReviewing(null) }
  const sendReview = async (e) => {
    e.preventDefault()
    const ok = reviewing
      ? await call('my_review', { p_booking: reviewing, p_rating: rating, p_comment: text, p_images: images })
      : await call('my_feedback', { p_content: text, p_images: images })
    if (ok) closeForm()
  }
  const form = (
    <form onSubmit={sendReview} className="card space-y-3 p-5">
      <h2 className="font-semibold">{reviewing ? 'Đánh giá kỳ nghỉ' : 'Góp ý cho khách sạn'}</h2>
      {reviewing && <select className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select>}
      <textarea className="input" rows={3} required minLength={2} value={text} onChange={(e) => setText(e.target.value)} />
      <ImageInput value={images} onChange={setImages} />
      <button className="btn-primary">Gửi</button>
    </form>
  )

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <nav className="flex flex-wrap gap-2">{TABS.map((t) => <button key={t} className={t === tab ? 'btn-primary' : 'btn-ghost'} onClick={() => { setTab(t); closeForm() }}>{t}</button>)}</nav>
      {tab === TABS[0] && <HomePage member />}
      {tab === TABS[1] && <>
        {current && <div className="card flex flex-wrap gap-2 p-4">
          {[['reception', 'Gọi lễ tân'], ['cleaning', 'Đặt dọn phòng'], ['checkout', 'Yêu cầu trả phòng']].map(([k, l]) => <button key={k} className="btn-gold" onClick={() => ask(k)}>{l}</button>)}
        </div>}
        {!stays.length && <p className="text-wood">Bạn chưa có đặt phòng nào.</p>}
        {stays.map((s) => <article key={s.id} className="card space-y-2 p-5">
          <h2 className="font-semibold text-forest">{s.code} · {s.rooms}</h2>
          <p className="text-sm">{formatDate(s.check_in)} – {formatDate(s.check_out)} · {formatVND(s.total)} <StatusBadge kind="booking" value={s.status} /></p>
          {s.requests.map((q) => <div key={q.id} className="border-t border-wood/10 pt-2 text-sm">
            {q.note} <StatusBadge kind="request" value={q.status} />
            {q.items?.map((i) => <p key={i.name}>{i.name} ×{i.qty} <StatusBadge kind="kitchen" value={i.progress} /></p>)}
          </div>)}
          {s.status === 'pending' && <button className="btn-ghost" onClick={() => window.confirm('Hủy đặt phòng này?') && call('cancel_my_booking', { p_booking: s.id }, 'Đã hủy.')}>Hủy đặt phòng</button>}
          {s.status === 'checked_out' && !s.reviewed && <button className="btn-gold" onClick={() => setReviewing(s.id)}>Đánh giá</button>}
        </article>)}
        {reviewing && form}
      </>}
      {tab === TABS[2] && <>
        {!current && <p className="text-sm text-wood">Bạn có thể xem thực đơn; đặt món được sau khi nhận phòng.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{services.map((s) => <article key={s.id} className="card overflow-hidden">
          {s.images?.[0] ? <img src={s.images[0]} alt={s.name} className="aspect-[4/3] w-full object-cover" /> : <div className="aspect-[4/3] bg-wood/10" />}
          <div className="space-y-2 p-4">
            <h2 className="font-semibold text-forest">{s.name}</h2>
            <p>{formatVND(s.price)}</p>
            <p className="text-sm text-wood">{s.description}</p>
            {current && <div className="flex gap-2">
              <input type="number" min={1} max={20} aria-label="Số lượng" className="input w-20" value={qty[s.id] || 1} onChange={(e) => setQty({ ...qty, [s.id]: Number(e.target.value) })} />
              <button className="btn-primary" onClick={() => ask('order', { p_service: s.id, p_qty: qty[s.id] || 1 })}>Đặt</button>
            </div>}
          </div>
        </article>)}</div>
      </>}
      {tab === TABS[3] && form}
      {tab === TABS[4] && <ProfilePage />}
      {tab === TABS[5] && <PaymentsTab />}
    </div>
  )
}

export default function AccountPage() {
  const { profile, role, loading, signOut } = useAuth()
  if (!supabase) return <p className="p-12 text-center">Cần cấu hình Supabase để dùng tài khoản khách.</p>
  if (loading) return <p className="p-12 text-center">Đang tải…</p>
  if (!profile) return <AuthForm />
  if (role !== 'customer') return <Navigate to={ROLE_HOME[role]} replace />
  return <><div className="mx-auto flex max-w-6xl justify-end gap-3 px-4 pt-4 text-sm">{profile.full_name}<button className="underline" onClick={signOut}>Đăng xuất</button></div><Portal /></>
}
