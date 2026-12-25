import { useState } from 'react'
import { supabase } from '../../services/supabase'
import { useToast } from './Toast'
import { friendlyError } from '../../utils/errors'
import { imageProblem, imageExt } from '../../utils/security'

export default function ImageInput({ value, onChange, single, onBusy }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const upload = async (e) => {
    const input = e.target
    setBusy(true)
    onBusy?.(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const urls = []
      for (const file of input.files) {
        const problem = imageProblem(file)
        if (problem) throw new Error(problem)
        const path = `${user.id}/${crypto.randomUUID()}.${imageExt(file)}`
        const { error } = await supabase.storage.from('photos').upload(path, file)
        if (error) throw error
        urls.push(supabase.storage.from('photos').getPublicUrl(path).data.publicUrl)
      }
      onChange(single ? urls.slice(0, 1) : [...value, ...urls])
    } catch (err) { toast.error(friendlyError(err, 'Không tải được ảnh (JPG/PNG/WEBP, tối đa 5MB).')) }
    input.value = ''
    setBusy(false)
    onBusy?.(false)
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">{value.map((u) => (
        <div key={u} className="relative">
          <img src={u} alt="" onError={() => toast.error('Ảnh không mở được. Kiểm tra bucket photos đã bật Public.')} className="h-20 w-20 rounded-lg object-cover" />
          <button type="button" aria-label="Bỏ ảnh" onClick={() => onChange(value.filter((x) => x !== u))} className="absolute right-0 top-0 rounded-full bg-warm px-1.5">×</button>
        </div>
      ))}</div>
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple={!single} disabled={busy} onChange={upload} />
      {busy && <p className="text-xs text-wood">Đang tải ảnh…</p>}
    </div>
  )
}
