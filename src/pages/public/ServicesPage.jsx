import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble, Utensils } from 'lucide-react'
import Photo from '../../components/common/Photo'
import PageBanner from '../../components/public/PageBanner'
import ServiceOrderModal from '../../components/portal/ServiceOrderModal'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../services/supabase'
import { formatVND } from '../../utils/format'
import { SERVICE_CATEGORIES } from '../../utils/hotelInfo'

const GROUPS = [
  { key: 'all', label: 'Tất cả', test: () => true },
  { key: 'food', label: 'Món ăn', test: (c) => c === 'food' },
  { key: 'drink', label: 'Đồ uống', test: (c) => c === 'drink' },
  { key: 'room', label: 'Dịch vụ phòng & tiện ích', test: (c) => !['food', 'drink'].includes(c) },
]

export default function ServicesPage() {
  const [services, setServices] = useState(null)
  const [group, setGroup] = useState('all')
  const [detail, setDetail] = useState(null)
  const { role } = useAuth()
  useEffect(() => {
    if (!supabase) return setServices([])
    supabase.from('services').select('*').eq('is_active', true).order('category').order('name').then(({ data }) => setServices(data || []))
  }, [])
  const test = GROUPS.find((g) => g.key === group).test
  const list = useMemo(() => (services || []).filter((s) => test(s.category)), [services, test])

  return (
    <>
      <PageBanner eyebrow="Dịch vụ" title="Ẩm thực & tiện ích tận phòng">
        Gọi món từ bếp khách sạn, yêu cầu dọn phòng theo ý bạn và nhiều tiện ích khác dành cho khách lưu trú.
      </PageBanner>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
        <div className="grid gap-4 md:grid-cols-2">
          <article className="card flex gap-4 p-5"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-soft text-wood"><Utensils className="h-5 w-5" /></span>
            <div><h2 className="text-lg font-semibold text-forest">Đặt đồ ăn</h2><p className="text-sm text-wood">Chọn món từ thực đơn, bếp chế biến và mang tới phòng. Theo dõi tiến trình từng món theo thời gian thực.</p></div></article>
          <article className="card flex gap-4 p-5"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-soft text-wood"><BedDouble className="h-5 w-5" /></span>
            <div><h2 className="text-lg font-semibold text-forest">Dịch vụ phòng</h2><p className="text-sm text-wood">Yêu cầu dọn phòng đúng thời điểm bạn muốn, thay khăn ga, bổ sung vật dụng hoặc gọi lễ tân.</p></div></article>
        </div>

        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-2" role="tablist">
            {GROUPS.map((g) => <button key={g.key} role="tab" aria-selected={g.key === group} className={`tab ${g.key === group ? 'active' : ''}`} onClick={() => setGroup(g.key)}>{g.label}</button>)}
          </div>
          {services === null && <p className="py-10 text-center text-wood">Đang tải…</p>}
          {services && !list.length && <p className="py-10 text-center text-wood">Chưa có dịch vụ nào trong mục này.</p>}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((s) => (
              <article key={s.id} onClick={() => setDetail(s)} onKeyDown={(e) => e.key === 'Enter' && setDetail(s)} tabIndex={0} role="button" aria-label={`Xem và đặt ${s.name}`}
                className="card flex cursor-pointer flex-col overflow-hidden transition-shadow hover:shadow-lg">
                <Photo src={s.images?.[0]} alt={s.name} className="aspect-[4/3] w-full" />
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <span className="chip w-fit">{SERVICE_CATEGORIES[s.category] || s.category}</span>
                  <h3 className="mt-1 font-semibold text-forest">{s.name}</h3>
                  <p className="line-clamp-2 text-sm text-wood">{s.description}</p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <p className="font-medium">{Number(s.price) > 0 ? formatVND(s.price) : 'Miễn phí'}</p>
                    <span className="text-sm font-medium text-forest">Đặt →</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-ivory p-6">
          <p className="max-w-xl text-wood">Dịch vụ được đặt trực tuyến dành cho khách <b>đang lưu trú</b>. Đăng nhập tài khoản khách hàng để gọi món và yêu cầu dịch vụ ngay trong phòng.</p>
          <Link to="/account/services" className="btn-primary">Đặt dịch vụ</Link>
        </div>
      </div>
      <ServiceOrderModal service={detail} onClose={() => setDetail(null)}
        orderLink={`/account/services?item=${detail?.id}`} orderLabel={role === 'customer' ? 'Đặt ngay trong tài khoản' : 'Đăng nhập để đặt'} />
    </>
  )
}
