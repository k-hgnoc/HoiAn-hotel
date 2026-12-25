import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Reviews } from './HomePage'
import { supabase } from '../../services/supabase'
import { formatVND } from '../../utils/format'

function Card({ item, price, note }) {
  return (
    <article className="card overflow-hidden">
      {item.images?.[0] ? <img src={item.images[0]} alt={item.name} className="aspect-[4/3] w-full object-cover" /> : <div className="aspect-[4/3] bg-wood/10" />}
      <div className="space-y-1 p-4">
        <h3 className="text-lg font-semibold text-forest">{item.name}</h3>
        <p className="font-medium">{formatVND(price)}{note}</p>
        <p className="text-sm text-wood">{item.description}</p>
        {item.amenities && <p className="text-sm text-wood">Tối đa {item.max_guests} khách · {item.amenities.join(', ')}</p>}
        <Link to="/account" className="btn-gold">{item.amenities ? 'Đặt phòng' : 'Đặt dịch vụ'}</Link>
      </div>
    </article>
  )
}

export default function LandingPage() {
  const [types, setTypes] = useState([])
  const [services, setServices] = useState([])
  useEffect(() => {
    supabase?.from('room_types').select('*').order('base_price').then(({ data }) => setTypes(data || []))
    supabase?.from('services').select('*').eq('is_active', true).order('category').limit(8).then(({ data }) => setServices(data || []))
  }, [])
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12">
      <section className="space-y-4">
        <h1 className="max-w-xl text-4xl font-semibold text-forest">Một mái nhà nhỏ giữa phố cổ Hội An</h1>
        <p className="text-wood">Tạo tài khoản để đặt phòng trước, gọi món, đặt dịch vụ và xem lịch sử của bạn.</p>
        <div className="flex gap-2"><Link to="/account?mode=register" className="btn-primary">Đăng ký</Link><Link to="/account" className="btn-ghost">Đăng nhập</Link></div>
      </section>
      <section className="space-y-3"><h2 className="text-2xl font-semibold text-forest">Các loại phòng</h2>
        <div className="grid gap-4 md:grid-cols-3">{types.map((t) => <Card key={t.id} item={t} price={t.base_price} note=" / đêm" />)}</div></section>
      <section className="space-y-3"><h2 className="text-2xl font-semibold text-forest">Thực đơn & dịch vụ</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{services.map((s) => <Card key={s.id} item={s} price={s.price} />)}</div></section>
      <Reviews />
    </div>
  )
}
