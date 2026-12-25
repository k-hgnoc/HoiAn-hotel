import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { supabase } from '../../services/supabase'
import { safeUrl } from '../../utils/security'

export default function Reviews({ limit = 6 }) {
  const [list, setList] = useState([])
  useEffect(() => {
    supabase?.from('reviews').select('id, guest_name, rating, comment, images, reply')
      .order('created_at', { ascending: false }).limit(limit).then(({ data }) => setList(data || []))
  }, [limit])
  if (!list.length) return null
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {list.map((r) => (
        <article key={r.id} className="card flex flex-col gap-3 p-5 text-sm">
          <div className="flex items-center gap-1 text-gold" aria-label={`${r.rating} sao`}>
            {Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-4 w-4 ${i < r.rating ? 'fill-gold' : 'text-wood/25'}`} />)}
          </div>
          <p className="flex-1 leading-relaxed">{r.comment}</p>
          {r.images?.length > 0 && <div className="flex gap-1">{r.images.map((u) => <a key={u} href={safeUrl(u)} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="h-14 w-14 rounded-lg object-cover" /></a>)}</div>}
          <p className="font-medium text-forest">{r.guest_name}</p>
          {r.reply && <p className="rounded-lg bg-wood-soft/60 p-3 text-wood"><b>Khách sạn:</b> {r.reply}</p>}
        </article>
      ))}
    </div>
  )
}
