import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Users } from 'lucide-react'
import Modal from '../../components/common/Modal'
import Photo from '../../components/common/Photo'
import PageBanner from '../../components/public/PageBanner'
import { supabase } from '../../services/supabase'
import { formatVND } from '../../utils/format'
import Promotions from '../../components/public/Promotions'
import { useSite } from '../../hooks/useSite'

function Gallery({ images = [], alt }) {
  const [i, setI] = useState(0)
  return (
    <div className="space-y-2">
      <Photo src={images[i]} alt={alt} className="aspect-[16/10] w-full rounded-card" />
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((u, k) => (
            <button key={u} onClick={() => setI(k)} aria-label={`Xem ảnh ${k + 1}`}
              className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${k === i ? 'border-gold' : 'border-transparent opacity-70'}`}>
              <img src={u} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function RoomsPage() {
  const site = useSite()
  const [types, setTypes] = useState(null)
  const [guests, setGuests] = useState(0)
  const [sort, setSort] = useState('asc')
  const [detail, setDetail] = useState(null)

  useEffect(() => {
    if (!supabase) return setTypes([])
    supabase.from('room_types').select('*').order('base_price').then(({ data }) => setTypes(data || []))
  }, [])

  const list = useMemo(() => (types || [])
    .filter((t) => !guests || t.max_guests >= guests)
    .sort((a, b) => (sort === 'asc' ? a.base_price - b.base_price : b.base_price - a.base_price)), [types, guests, sort])

  return (
    <>
      <PageBanner eyebrow="Phòng nghỉ" title="Không gian nghỉ dưỡng ấm cúng">
        Mỗi loại phòng đều được bài trí theo phong cách Hội An, đầy đủ tiện nghi cho kỳ nghỉ của bạn.
      </PageBanner>
      <Promotions title="Ưu đãi đang diễn ra" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
        <div className="card flex flex-wrap items-center gap-3 p-4">
          <label className="flex items-center gap-2 text-sm text-wood">Số khách
            <select className="input w-auto" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
              <option value={0}>Tất cả</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} khách trở lên</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-wood">Sắp xếp
            <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="asc">Giá thấp → cao</option><option value="desc">Giá cao → thấp</option>
            </select>
          </label>
          <Link to="/account/bookings" className="btn-gold ml-auto">Kiểm tra phòng trống theo ngày</Link>
        </div>

        {types === null && <p className="py-12 text-center text-wood">Đang tải…</p>}
        {types && !supabase && <p className="py-12 text-center text-wood">Chưa kết nối cơ sở dữ liệu nên chưa có danh sách phòng.</p>}
        {types && supabase && !list.length && <p className="py-12 text-center text-wood">Không có loại phòng phù hợp. Hãy thử thay đổi bộ lọc.</p>}

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => (
            <article key={t.id} className="card flex flex-col overflow-hidden">
              <button onClick={() => setDetail(t)} className="block overflow-hidden text-left" aria-label={`Xem chi tiết ${t.name}`}>
                <Photo src={t.images?.[0]} alt={t.name} className="aspect-[4/3] w-full transition-transform duration-500 hover:scale-105" />
              </button>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-xl font-semibold text-forest">{t.name}</h2>
                  <span className="flex items-center gap-1 whitespace-nowrap text-sm text-wood"><Users className="h-4 w-4" />{t.max_guests}</span>
                </div>
                <p className="line-clamp-2 text-sm text-wood">{t.description}</p>
                <div className="flex flex-wrap gap-1">{t.amenities?.slice(0, 4).map((a) => <span key={a} className="chip">{a}</span>)}{t.amenities?.length > 4 && <span className="chip">+{t.amenities.length - 4}</span>}</div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <p className="font-semibold text-forest">{formatVND(t.base_price)}<span className="text-sm font-normal text-wood"> / đêm</span></p>
                  <button className="btn-ghost" onClick={() => setDetail(t)}>Chi tiết</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name || ''} size="lg"
        footer={<><button className="btn-ghost" onClick={() => setDetail(null)}>Đóng</button><Link to="/account/bookings" className="btn-gold">Chọn ngày & đặt phòng</Link></>}>
        {detail && (
          <div className="space-y-4">
            <Gallery images={detail.images} alt={detail.name} />
            <p className="text-sm leading-relaxed text-wood">{detail.description}</p>
            <div>
              <h3 className="mb-2 font-semibold text-forest">Tiện nghi</h3>
              <ul className="grid gap-1 text-sm sm:grid-cols-2">{detail.amenities?.map((a) => <li key={a} className="flex items-center gap-2"><Check className="h-4 w-4 text-forest" />{a}</li>)}</ul>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ivory p-3 text-sm">
              <span>Tối đa <b>{detail.max_guests}</b> khách · Nhận phòng {site.check_in_time} · Trả phòng {site.check_out_time}</span>
              <span className="text-lg font-semibold text-forest">{formatVND(detail.base_price)} / đêm</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
