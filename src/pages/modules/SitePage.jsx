import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import FormField from '../../components/common/FormField'
import ImageInput from '../../components/common/ImageInput'
import { useToast } from '../../components/common/Toast'
import { refreshSite, SITE_DEFAULTS } from '../../hooks/useSite'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import ModulePage from './ModulePage'

const TABS = [['content', 'Nội dung & ảnh'], ['promotions', 'Khuyến mãi'], ['site-notices', 'Thông báo'], ['local-places', 'Địa điểm Hội An (AI)']]

const TEXT_FIELDS = {
  hero: [['hero_title', 'Tiêu đề lớn'], ['hero_subtitle', 'Giới thiệu ngắn', 'area']],
  about: [['about_title', 'Tiêu đề'], ['about_text', 'Nội dung giới thiệu', 'area']],
  ai: [['ai_breakfast', 'Bữa sáng (giờ, giá, thực đơn…)', 'area'], ['ai_laundry', 'Giặt ủi', 'area'], ['ai_transport', 'Đưa đón / thuê xe / taxi', 'area'], ['ai_facilities', 'Tiện ích chung (wifi, hồ bơi, chỗ đậu xe…)', 'area'],
    ['ai_booking_policy', 'Chính sách đặt phòng / đặt cọc', 'area'], ['ai_cancellation_policy', 'Chính sách hủy phòng', 'area'], ['ai_other', 'Thông tin khác cho khách', 'area']],
  contact: [['address', 'Địa chỉ'], ['phone', 'Điện thoại'], ['email', 'Email'], ['check_in_time', 'Giờ nhận phòng'], ['check_out_time', 'Giờ trả phòng']],
}

function ContentForm() {
  const toast = useToast()
  const [v, setV] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.from('site_content').select('value').eq('key', 'general').maybeSingle().then(({ data, error }) => {
      if (error) return toast.error(friendlyError(error, 'Chưa có bảng site_content. Hãy chạy supabase/upgrade_v5.sql.'))
      setV({ ...Object.fromEntries(Object.keys(SITE_DEFAULTS).map((k) => [k, Array.isArray(SITE_DEFAULTS[k]) ? [] : ''])), ...(data?.value || {}) })
    })
  }, [toast])

  const set = (k, x) => setV((o) => ({ ...o, [k]: x }))
  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.from('site_content').upsert({ key: 'general', value: v }, { onConflict: 'key' })
    setSaving(false)
    if (error) return toast.error(friendlyError(error, error.message))
    await refreshSite()
    toast.success('Đã cập nhật trang chung.')
  }

  if (!supabase) return <p className="card p-8 text-center text-sm text-wood">Chế độ demo: hãy điền .env để dùng chức năng này.</p>
  if (!v) return <p className="card p-8 text-center text-sm text-wood">Đang tải…</p>

  const fields = (list) => list.map(([k, label, t]) => (
    <FormField key={k} label={label} hint={t !== 'area' && v[k] === '' ? `Để trống sẽ dùng mặc định: ${SITE_DEFAULTS[k]}` : undefined}>
      {t === 'area' ? <textarea className="input" rows={4} value={v[k] || ''} onChange={(e) => set(k, e.target.value)} placeholder={SITE_DEFAULTS[k]} />
        : <input className="input" value={v[k] || ''} onChange={(e) => set(k, e.target.value)} />}
    </FormField>
  ))
  const section = (title, hint, children) => (
    <section className="card space-y-4 p-5"><div><h2 className="text-lg font-semibold text-forest">{title}</h2>{hint && <p className="text-sm text-wood">{hint}</p>}</div>{children}</section>
  )

  return (
    <form onSubmit={save} className="space-y-5">
      {section('Banner đầu trang chủ', 'Ảnh nền, tiêu đề và giới thiệu ngắn ở đầu trang Tổng quan.', <>
        {fields(TEXT_FIELDS.hero)}
        <div><p className="mb-1 text-sm font-medium text-forest-900">Ảnh nền (chỉ dùng ảnh đầu tiên; nên chọn ảnh ngang, tối)</p>
          <ImageInput single onBusy={setUploading} value={v.hero_images || []} onChange={(x) => set('hero_images', x)} /></div>
      </>)}
      {section('Giới thiệu "Về chúng tôi"', undefined, <>
        {fields(TEXT_FIELDS.about)}
        <div><p className="mb-1 text-sm font-medium text-forest-900">Ảnh minh họa (hiển thị tối đa 3 ảnh đầu)</p>
          <ImageInput onBusy={setUploading} value={v.about_images || []} onChange={(x) => set('about_images', x)} /></div>
      </>)}
      {section('Thông tin liên hệ & giờ nhận/trả phòng', 'Hiển thị ở chân trang và khi khách đặt phòng.', <div className="grid gap-3 sm:grid-cols-2">{fields(TEXT_FIELDS.contact)}</div>)}
      {section('Thông tin cho trợ lý AI (Concierge)', 'Trợ lý chỉ trả lời dựa trên nội dung bạn nhập ở đây. Để trống mục nào thì trợ lý sẽ báo "chưa có thông tin" và mời khách liên hệ lễ tân.', fields(TEXT_FIELDS.ai))}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={saving || uploading}>{uploading ? 'Đang tải ảnh…' : saving ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
        <a href="/" target="_blank" rel="noreferrer" className="btn-ghost"><ExternalLink className="h-4 w-4" />Xem trang chung</a>
      </div>
    </form>
  )
}

export default function SitePage() {
  const [tab, setTab] = useState('content')
  return (
    <div className="space-y-5">
      <PageHeader title="Quản lý trang chung" subtitle="Cập nhật nội dung, ảnh, khuyến mãi và thông báo hiển thị cho khách." />
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'content' ? <ContentForm /> : <ModulePage key={tab} name={tab} />}
    </div>
  )
}
