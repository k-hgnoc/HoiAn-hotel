import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, Coffee, HeartHandshake, Landmark, MapPin, Utensils } from 'lucide-react'
import Lantern from '../../components/common/Lantern'
import Photo from '../../components/common/Photo'
import Reviews from '../../components/common/Reviews'
import Promotions from '../../components/public/Promotions'
import SectionHeading from '../../components/public/SectionHeading'
import { useSite } from '../../hooks/useSite'
import { supabase } from '../../services/supabase'
import { formatVND } from '../../utils/format'

const VALUES = [
  { icon: Landmark, title: 'Nét xưa phố cổ', text: 'Không gian gỗ, gạch và đèn lồng gợi nhớ những ngôi nhà cổ Hội An, nhưng tiện nghi đủ đầy cho kỳ nghỉ hôm nay.' },
  { icon: Utensils, title: 'Hương vị địa phương', text: 'Cao lầu, mì Quảng, cơm gà… được chế biến tại bếp khách sạn và mang tận phòng khi bạn cần.' },
  { icon: HeartHandshake, title: 'Phục vụ như người nhà', text: 'Đội ngũ nhỏ nhưng tận tâm: dọn phòng theo ý bạn, gợi ý lịch trình, hỗ trợ mọi lúc.' },
  { icon: MapPin, title: 'Vị trí thuận tiện', text: 'Đi bộ vài phút là tới các điểm tham quan, chợ đêm và bờ sông Hoài.' },
]

export default function AboutPage() {
  const site = useSite()
  const [types, setTypes] = useState([])
  const [services, setServices] = useState([])
  useEffect(() => {
    supabase?.from('room_types').select('*').order('base_price').limit(3).then(({ data }) => setTypes(data || []))
    supabase?.from('services').select('*').eq('is_active', true).in('category', ['food', 'drink']).limit(4).then(({ data }) => setServices(data || []))
  }, [])

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-forest-900 text-ivory">
        {site.hero_images[0] && <><img src={site.hero_images[0]} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-forest-900/70" /></>}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(213,172,85,.25),transparent_55%)]" />
        <div className="pointer-events-none absolute right-6 top-0 hidden gap-8 md:flex" aria-hidden="true">
          <Lantern size={38} className="-translate-y-6" /><Lantern size={56} color="#C9573C" /><Lantern size={42} className="-translate-y-10" /><Lantern size={50} color="#C9573C" className="translate-y-2" />
        </div>
        <div className="relative mx-auto max-w-6xl space-y-6 px-4 py-20 sm:py-28">
          <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">Hội An · Việt Nam</p>
          <h1 className="max-w-2xl text-4xl font-semibold leading-tight text-warm sm:text-6xl">{site.hero_title}</h1>
          <p className="max-w-xl text-lg text-ivory/80">{site.hero_subtitle}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/rooms" className="btn-gold px-6 py-3 text-base">Xem phòng & đặt ngay</Link>
            <Link to="/services" className="btn border border-ivory/30 px-6 py-3 text-base text-ivory hover:bg-ivory/10">Khám phá dịch vụ</Link>
          </div>
        </div>
        <div className="relative border-t border-ivory/10 bg-forest-800/60">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-5 text-sm sm:grid-cols-4">
            <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-gold" />Nhận phòng từ {site.check_in_time}</p>
            <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-gold" />Trả phòng trước {site.check_out_time}</p>
            <p className="flex items-center gap-2"><Coffee className="h-4 w-4 text-gold" />Gọi món ngay tại phòng</p>
            <p className="flex items-center gap-2"><HeartHandshake className="h-4 w-4 text-gold" />Hỗ trợ 24/7</p>
          </div>
        </div>
      </section>

      <Promotions />

      {/* Về chúng tôi */}
      <section className="mx-auto max-w-6xl space-y-10 px-4 py-16">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <SectionHeading eyebrow="Về chúng tôi" title={site.about_title}>{site.about_text}</SectionHeading>
          <div className="grid grid-cols-2 gap-3">
            <Photo src={site.about_images[0] || types[0]?.images?.[0]} alt="" className="col-span-2 h-48 w-full rounded-card" />
            <Photo src={site.about_images[1] || types[1]?.images?.[0]} alt="" className="h-36 w-full rounded-card" />
            <Photo src={site.about_images[2] || services[0]?.images?.[0]} alt="" className="h-36 w-full rounded-card" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="card space-y-3 p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-soft text-wood"><Icon className="h-5 w-5" /></span>
              <h3 className="text-lg font-semibold text-forest">{title}</h3>
              <p className="text-sm text-wood">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Phòng nổi bật */}
      {types.length > 0 && (
        <section className="bg-ivory py-16">
          <div className="mx-auto max-w-6xl space-y-8 px-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionHeading eyebrow="Phòng nghỉ" title="Chọn không gian dành cho bạn" />
              <Link to="/rooms" className="inline-flex items-center gap-1 text-sm font-medium text-forest hover:underline">Xem tất cả phòng <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {types.map((t) => (
                <Link key={t.id} to="/rooms" className="card group overflow-hidden transition-shadow hover:shadow-lg">
                  <Photo src={t.images?.[0]} alt={t.name} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-105" />
                  <div className="space-y-1 p-4">
                    <h3 className="text-lg font-semibold text-forest">{t.name}</h3>
                    <p className="text-sm text-wood">Tối đa {t.max_guests} khách</p>
                    <p className="font-medium">{formatVND(t.base_price)} <span className="text-sm font-normal text-wood">/ đêm</span></p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Dịch vụ nổi bật */}
      <section className="mx-auto max-w-6xl space-y-8 px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading eyebrow="Dịch vụ" title="Ẩm thực & tiện ích ngay tại khách sạn" />
          <Link to="/services" className="inline-flex items-center gap-1 text-sm font-medium text-forest hover:underline">Xem tất cả dịch vụ <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {services.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((s) => (
              <article key={s.id} className="card overflow-hidden">
                <Photo src={s.images?.[0]} alt={s.name} className="aspect-[4/3] w-full" />
                <div className="p-4"><h3 className="font-semibold text-forest">{s.name}</h3><p className="text-sm text-wood">{formatVND(s.price)}</p></div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Đánh giá */}
      <section className="mx-auto max-w-6xl space-y-6 px-4">
        <SectionHeading eyebrow="Khách nói gì" title="Cảm nhận từ khách lưu trú" />
        <Reviews />
      </section>

      {/* CTA */}
      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-forest p-8 text-ivory">
          <div><h2 className="text-2xl font-semibold text-warm">Sẵn sàng cho kỳ nghỉ tại Hội An?</h2><p className="text-ivory/80">Tạo tài khoản để đặt phòng, gọi món và theo dõi lịch lưu trú của bạn.</p></div>
          <Link to="/account?mode=register" className="btn-gold px-6 py-3">Tạo tài khoản miễn phí</Link>
        </div>
      </section>
    </>
  )
}
