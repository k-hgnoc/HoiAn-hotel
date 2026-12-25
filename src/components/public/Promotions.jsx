import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Tag } from 'lucide-react'
import Photo from '../common/Photo'
import { useToast } from '../common/Toast'
import SectionHeading from './SectionHeading'
import { supabase } from '../../services/supabase'
import { formatDate } from '../../utils/format'
import { todayISO } from '../../utils/dates'

// Các chương trình khuyến mãi đang chạy (do chủ khách sạn cấu hình). Không có thì không hiển thị gì.
export default function Promotions({ title = 'Ưu đãi dành cho bạn' }) {
  const toast = useToast()
  const [list, setList] = useState([])
  useEffect(() => {
    supabase?.from('promotions').select('*').order('sort_order').order('created_at', { ascending: false }).limit(6)
      .then(({ data }) => {
        const t = todayISO()
        setList((data || []).filter((p) => (!p.starts_on || p.starts_on <= t) && (!p.ends_on || p.ends_on >= t)))
      })
  }, [])
  if (!list.length) return null
  const copy = async (code) => {
    try { await navigator.clipboard.writeText(code); toast.success(`Đã sao chép mã ${code}`) } catch { toast.info(`Mã ưu đãi: ${code}`) }
  }
  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-12">
      <SectionHeading eyebrow="Khuyến mãi" title={title} />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <article key={p.id} className="card flex flex-col overflow-hidden border-gold/40">
            <div className="relative">
              <Photo src={p.images?.[0]} alt={p.title} className="aspect-[16/9] w-full" />
              {p.badge && <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-sm font-bold text-forest-900 shadow">{p.badge}</span>}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
              <h3 className="text-lg font-semibold text-forest">{p.title}</h3>
              {p.description && <p className="text-sm text-wood">{p.description}</p>}
              {p.ends_on && <p className="text-xs text-wood/80">Áp dụng đến {formatDate(p.ends_on)}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                {p.code && <button onClick={() => copy(p.code)} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gold px-3 py-1.5 text-sm font-semibold text-forest" aria-label={`Sao chép mã ${p.code}`}><Tag className="h-4 w-4" />{p.code}<Copy className="h-3.5 w-3.5 opacity-60" /></button>}
                <Link to="/account/bookings" className="btn-primary ml-auto">Đặt phòng</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
