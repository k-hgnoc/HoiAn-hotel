import { useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import FormField from '../../components/common/FormField'
import ImageInput from '../../components/common/ImageInput'
import { useToast } from '../../components/common/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'

export default function ProfilePage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [v, setV] = useState(null)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    supabase?.from('profiles').select('full_name, phone, address, avatar').eq('id', profile.id).single()
      .then(({ data, error }) => (error ? toast.error(friendlyError(error)) : setV(data)))
  }, [profile.id])
  const save = async (e) => {
    e.preventDefault()
    const { error } = await supabase.rpc('update_my_profile', Object.fromEntries(Object.entries(v).map(([k, x]) => [`p_${k}`, x])))
    error ? toast.error(friendlyError(error)) : toast.success('Đã lưu hồ sơ.')
  }
  if (!v) return <p className="text-wood">{supabase ? 'Đang tải…' : 'Cần cấu hình Supabase.'}</p>
  return (
    <div className="max-w-lg space-y-4">
      <PageHeader title="Hồ sơ của tôi" />
      <form onSubmit={save} className="card space-y-3 p-5">
        {v.avatar[0] && <img src={v.avatar[0]} alt="Ảnh đại diện" className="h-28 w-28 rounded-full object-cover" />}
        <ImageInput onBusy={setUploading} single value={v.avatar} onChange={(avatar) => setV({ ...v, avatar })} />
        {[['full_name', 'Họ tên'], ['phone', 'Điện thoại'], ['address', 'Địa chỉ']].map(([k, l]) => (
          <FormField key={k} label={l}><input className="input" required={k === 'full_name'} value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></FormField>
        ))}
        <button className="btn-primary" disabled={uploading}>{uploading ? 'Đang tải ảnh…' : 'Lưu'}</button>
      </form>
    </div>
  )
}
