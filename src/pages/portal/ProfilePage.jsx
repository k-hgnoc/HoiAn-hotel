import { useEffect, useState } from 'react'
import { KeyRound, LogOut, MessageSquareText } from 'lucide-react'
import FormField from '../../components/common/FormField'
import ImageInput from '../../components/common/ImageInput'
import { useToast } from '../../components/common/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { usePortal } from '../../contexts/PortalContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { nightsBetween } from '../../utils/dates'

function InfoForm() {
  const { profile, email, refreshProfile } = useAuth()
  const toast = useToast()
  const [v, setV] = useState(null)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    supabase.from('profiles').select('full_name, phone, address, avatar').eq('id', profile.id).single()
      .then(({ data, error }) => (error ? toast.error(friendlyError(error)) : setV({ ...data, avatar: data.avatar || [] })))
  }, [profile.id, toast])
  const save = async (e) => {
    e.preventDefault()
    const { error } = await supabase.rpc('update_my_profile', { p_full_name: v.full_name, p_phone: v.phone, p_address: v.address, p_avatar: v.avatar })
    if (error) return toast.error(friendlyError(error))
    toast.success('Đã lưu thông tin.'); refreshProfile()
  }
  if (!v) return <p className="card p-6 text-wood">Đang tải…</p>
  return (
    <form onSubmit={save} className="card space-y-4 p-5">
      <h2 className="text-lg font-semibold text-forest">Thông tin cá nhân</h2>
      <div className="flex items-center gap-4">
        {v.avatar[0] ? <img src={v.avatar[0]} alt="Ảnh đại diện" className="h-20 w-20 rounded-full object-cover" />
          : <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gold-soft font-display text-3xl text-wood">{v.full_name?.[0]?.toUpperCase()}</span>}
        <div className="flex-1"><ImageInput onBusy={setUploading} single value={v.avatar} onChange={(avatar) => setV({ ...v, avatar })} /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Họ tên" required><input className="input" required value={v.full_name || ''} onChange={(e) => setV({ ...v, full_name: e.target.value })} /></FormField>
        <FormField label="Số điện thoại"><input className="input" type="tel" value={v.phone || ''} onChange={(e) => setV({ ...v, phone: e.target.value })} /></FormField>
        <FormField label="Email đăng nhập" hint="Email không thể thay đổi tại đây."><input className="input bg-ivory" value={email || ''} readOnly /></FormField>
        <FormField label="Địa chỉ"><input className="input" value={v.address || ''} onChange={(e) => setV({ ...v, address: e.target.value })} /></FormField>
      </div>
      <button className="btn-primary" disabled={uploading}>{uploading ? 'Đang tải ảnh…' : 'Lưu thay đổi'}</button>
    </form>
  )
}

function PasswordForm() {
  const toast = useToast()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (pw !== pw2) return toast.error('Mật khẩu nhập lại không khớp.')
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) return toast.error(error.message)
    toast.success('Đã đổi mật khẩu.'); setPw(''); setPw2('')
  }
  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-forest"><KeyRound className="h-5 w-5" />Đổi mật khẩu</h2>
      <input className="input" type="password" minLength={6} required placeholder="Mật khẩu mới" aria-label="Mật khẩu mới" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <input className="input" type="password" minLength={6} required placeholder="Nhập lại mật khẩu" aria-label="Nhập lại mật khẩu" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      <button className="btn-ghost">Cập nhật mật khẩu</button>
    </form>
  )
}

function FeedbackForm() {
  const { call } = usePortal()
  const [text, setText] = useState('')
  const [images, setImages] = useState([])
  const [uploading, setUploading] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    if (await call('my_feedback', { p_content: text, p_images: images }, 'Cảm ơn bạn đã góp ý!')) { setText(''); setImages([]) }
  }
  return (
    <form onSubmit={send} className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-forest"><MessageSquareText className="h-5 w-5" />Góp ý cho khách sạn</h2>
      <textarea className="input" rows={3} required minLength={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Điều gì chúng tôi có thể làm tốt hơn?" aria-label="Nội dung góp ý" />
      <ImageInput value={images} onChange={setImages} onBusy={setUploading} />
      <button className="btn-primary" disabled={uploading}>Gửi góp ý</button>
    </form>
  )
}

export default function ProfilePage() {
  const { profile, signOut } = useAuth()
  const { stays } = usePortal()
  const done = stays.filter((s) => s.status === 'checked_out')
  const nights = done.reduce((n, s) => n + nightsBetween(s.check_in, s.check_out), 0)
  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-semibold text-forest">Trang cá nhân</h1><p className="text-wood">Quản lý thông tin tài khoản của {profile.full_name}.</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[['Lượt đặt phòng', stays.length], ['Kỳ nghỉ hoàn thành', done.length], ['Tổng số đêm', nights]].map(([l, n]) => (
          <div key={l} className="card p-4 text-center"><p className="text-2xl font-semibold text-forest">{n}</p><p className="text-sm text-wood">{l}</p></div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><InfoForm /></div>
        <div className="space-y-6"><PasswordForm /><FeedbackForm />
          <button className="btn-ghost w-full" onClick={signOut}><LogOut className="h-4 w-4" />Đăng xuất</button></div>
      </div>
    </div>
  )
}
