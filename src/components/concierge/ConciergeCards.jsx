import { BedDouble, Clock, MapPin, Users, Wallet, Footprints } from 'lucide-react'
import { formatVND } from '../../utils/format'

const CATEGORY = { restaurant: 'Nhà hàng', cafe: 'Cà phê & trà', specialty: 'Đặc sản', attraction: 'Điểm tham quan', activity: 'Hoạt động' }

const Row = ({ icon: Icon, children }) => (
  <p className="flex items-start gap-1.5 text-xs text-cc-ink/80"><Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cc-teal" />{children}</p>
)

// Chỉ hiển thị trường có dữ liệu thật trong database — không bao giờ điền giá trị giả.
export function PlaceCard({ c }) {
  return (
    <article className="overflow-hidden rounded-xl border border-cc-navy/10 bg-white">
      {c.image && <img src={c.image} alt={c.name} loading="lazy" className="h-24 w-full object-cover" />}
      <div className="space-y-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-sans text-sm font-semibold leading-snug text-cc-navy">{c.name}</h4>
          <span className="shrink-0 rounded-full bg-cc-teal/10 px-2 py-0.5 text-[11px] font-medium text-cc-navy2">{CATEGORY[c.category] || c.category}</span>
        </div>
        {c.description && <p className="text-xs leading-relaxed text-cc-ink/80">{c.description}</p>}
        {c.address && <Row icon={MapPin}>{c.address}</Row>}
        {c.distance && <Row icon={Footprints}>{c.distance}</Row>}
        {c.priceRange && <Row icon={Wallet}>{c.priceRange}</Row>}
        {c.openingHours && <Row icon={Clock}>{c.openingHours}</Row>}
        {c.reason && <p className="text-xs italic text-cc-muted">{c.reason}</p>}
        {!c.verified && <p className="text-[11px] text-cc-muted">Thông tin mang tính tham khảo — nên xác nhận với lễ tân.</p>}
      </div>
    </article>
  )
}

export function RoomCard({ c }) {
  return (
    <article className="space-y-1.5 rounded-xl border border-cc-navy/10 bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="flex items-center gap-1.5 font-sans text-sm font-semibold text-cc-navy"><BedDouble className="h-4 w-4 text-cc-teal" />{c.name}</h4>
        <span className="shrink-0 text-sm font-semibold text-cc-navy2">{formatVND(c.price)}<span className="text-[11px] font-normal text-cc-muted">/đêm</span></span>
      </div>
      {c.description && <p className="text-xs leading-relaxed text-cc-ink/80">{c.description}</p>}
      <Row icon={Users}>Tối đa {c.maxGuests} khách</Row>
      {c.amenities?.length > 0 && <div className="flex flex-wrap gap-1 pt-0.5">{c.amenities.map((a) => <span key={a} className="rounded-full bg-cc-bg px-2 py-0.5 text-[11px] text-cc-ink">{a}</span>)}</div>}
    </article>
  )
}

export default function Cards({ cards }) {
  if (!cards?.length) return null
  return <div className="mt-2 space-y-2">{cards.map((c) => (c.kind === 'room' ? <RoomCard key={c.id} c={c} /> : <PlaceCard key={c.id} c={c} />))}</div>
}
