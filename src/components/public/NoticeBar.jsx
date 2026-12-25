import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Megaphone, X } from 'lucide-react'
import { supabase } from '../../services/supabase'
import { todayISO } from '../../utils/dates'

const TONE = { info: 'bg-forest-800 text-ivory', sale: 'bg-gold text-forest-900', warning: 'bg-red-700 text-white' }
const KEY = 'hoian_dismissed_notices'
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]') } catch { return [] } }

// Thanh thông báo do chủ khách sạn đăng (trên cùng trang chung và trang khách hàng)
export default function NoticeBar() {
  const [list, setList] = useState([])
  const [hidden, setHidden] = useState(read)
  useEffect(() => {
    supabase?.from('site_notices').select('id, message, level, link_label, link_url, starts_on, ends_on').order('created_at', { ascending: false }).limit(3)
      .then(({ data }) => {
        const t = todayISO()
        setList((data || []).filter((n) => (!n.starts_on || n.starts_on <= t) && (!n.ends_on || n.ends_on >= t)))
      })
  }, [])
  const close = (id) => {
    const next = [...hidden, id]
    setHidden(next)
    try { sessionStorage.setItem(KEY, JSON.stringify(next)) } catch { /* bỏ qua */ }
  }
  const link = (n) => {
    if (!n.link_url) return null
    const label = n.link_label || 'Xem thêm'
    const cls = 'whitespace-nowrap font-semibold underline underline-offset-2'
    return /^https?:\/\//.test(n.link_url)
      ? <a href={n.link_url} target="_blank" rel="noopener noreferrer" className={cls}>{label}</a>
      : <Link to={n.link_url} className={cls}>{label}</Link>
  }
  return list.filter((n) => !hidden.includes(n.id)).map((n) => (
    <div key={n.id} role="status" className={`${TONE[n.level] || TONE.info} px-4 py-2 text-sm`}>
      <div className="mx-auto flex max-w-6xl items-center gap-3">
        <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="flex-1">{n.message} {link(n)}</p>
        <button onClick={() => close(n.id)} aria-label="Ẩn thông báo" className="opacity-80 hover:opacity-100"><X className="h-4 w-4" /></button>
      </div>
    </div>
  ))
}
