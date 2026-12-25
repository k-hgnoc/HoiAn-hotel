import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Star, Users } from 'lucide-react'
import FormField from '../../components/common/FormField'
import ImageInput from '../../components/common/ImageInput'
import Modal from '../../components/common/Modal'
import Photo from '../../components/common/Photo'
import { useToast } from '../../components/common/Toast'
import MonthCalendar from '../../components/portal/MonthCalendar'
import PaymentsPanel from '../../components/portal/PaymentsPanel'
import StayCard from '../../components/portal/StayCard'
import { usePortal } from '../../contexts/PortalContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { formatVND, formatDate } from '../../utils/format'
import { nightsBetween } from '../../utils/dates'
import { useSite } from '../../hooks/useSite'

const TABS = [['new', 'Đặt phòng mới'], ['mine', 'Phòng đã đặt'], ['invoices', 'Hóa đơn & thanh toán']]

function NewBooking({ onDone }) {
  const toast = useToast()
  const site = useSite()
  const { stays, load } = usePortal()
  const [range, setRange] = useState({ start: '', end: '' })
  const [guests, setGuests] = useState(2)
  const [rooms, setRooms] = useState(null)
  const [busy, setBusy] = useState(false)
  const [room, setRoom] = useState(null)
  const [notes, setNotes] = useState('')
  const nights = range.end ? nightsBetween(range.start, range.end) : 0

  const pick = (iso) => {
    setRooms(null)
    if (!range.start || range.end) return setRange({ start: iso, end: '' })
    if (iso > range.start) setRange({ ...range, end: iso })
    else setRange({ start: iso, end: '' })
  }
  const search = async () => {
    setBusy(true)
    const { data, error } = await supabase.rpc('get_available_rooms', { p_check_in: range.start, p_check_out: range.end, p_guests: guests })
    setBusy(false)
    if (error) return toast.error(friendlyError(error))
    setRooms(data || [])
  }
  const book = async () => {
    setBusy(true)
    const { data, error } = await supabase.rpc('book_my_room', { p_room_id: room.room_id, p_check_in: range.start, p_check_out: range.end, p_guests: guests, p_notes: notes || null })
    setBusy(false)
    if (error) return toast.error(friendlyError(error))
    toast.success(`Đã gửi yêu cầu đặt phòng. Mã: ${data?.[0]?.booking_code}`)
    setRoom(null); setRooms(null); setRange({ start: '', end: '' }); setNotes('')
    await load()
    onDone()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="card space-y-4 self-start p-5 lg:col-span-2">
        <h2 className="text-lg font-semibold text-forest">1. Chọn ngày nhận – trả phòng</h2>
        <p className="text-sm text-wood">Bấm một ngày để nhận phòng, bấm ngày sau đó để trả phòng. Các đêm bạn đã đặt được tô màu.</p>
        <MonthCalendar stays={stays} range={range} onPick={pick} selectable />
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-ivory p-3 text-sm">
          <div><p className="text-wood/70">Nhận phòng</p><p className="font-medium">{range.start ? formatDate(range.start) : '—'}</p></div>
          <div><p className="text-wood/70">Trả phòng</p><p className="font-medium">{range.end ? formatDate(range.end) : '—'}</p></div>
        </div>
        <FormField label="Số khách"><input className="input" type="number" min={1} max={10} value={guests} onChange={(e) => { setGuests(Number(e.target.value)); setRooms(null) }} /></FormField>
        <button className="btn-primary w-full" disabled={!nights || busy || guests < 1} onClick={search}><Search className="h-4 w-4" />{busy && !room ? 'Đang tìm…' : nights ? `Tìm phòng trống (${nights} đêm)` : 'Chọn ngày để tìm phòng'}</button>
      </section>

      <section className="space-y-4 lg:col-span-3">
        <h2 className="text-lg font-semibold text-forest">2. Chọn phòng</h2>
        {rooms === null && <div className="card p-10 text-center text-wood">Chọn ngày và bấm “Tìm phòng trống” để xem các phòng còn trống cho kỳ nghỉ của bạn.</div>}
        {rooms && !rooms.length && <div className="card p-10 text-center text-wood">Không còn phòng phù hợp trong thời gian này. Hãy thử đổi ngày hoặc số khách.</div>}
        {rooms?.map((r) => (
          <article key={r.room_id} className="card flex flex-col overflow-hidden sm:flex-row">
            <Photo src={r.image_url} alt={r.room_name} className="h-44 w-full shrink-0 sm:h-auto sm:w-48" />
            <div className="flex flex-1 flex-col gap-2 p-4">
              <div className="flex items-start justify-between gap-2"><h3 className="text-lg font-semibold text-forest">{r.room_name}</h3><span className="flex items-center gap-1 text-sm text-wood"><Users className="h-4 w-4" />{r.capacity}</span></div>
              <p className="text-sm text-wood">{r.type_name}</p>
              <div className="flex flex-wrap gap-1">{r.amenities?.slice(0, 5).map((a) => <span key={a} className="chip">{a}</span>)}</div>
              <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                <div><p className="font-semibold text-forest">{formatVND(r.price)} <span className="text-sm font-normal text-wood">/ đêm</span></p><p className="text-xs text-wood">Tạm tính {nights} đêm: {formatVND(r.price * nights)}</p></div>
                <button className="btn-gold" onClick={() => setRoom(r)}>Đặt phòng</button>
              </div>
            </div>
          </article>
        ))}
      </section>

      <Modal open={!!room} onClose={() => setRoom(null)} busy={busy} title="Xác nhận đặt phòng"
        footer={<><button className="btn-ghost" disabled={busy} onClick={() => setRoom(null)}>Quay lại</button><button className="btn-primary" disabled={busy} onClick={book}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu đặt phòng'}</button></>}>
        {room && (
          <div className="space-y-4 text-sm">
            <div className="space-y-2 rounded-lg bg-ivory p-4">
              <p className="text-base font-semibold text-forest">{room.room_name} · {room.type_name}</p>
              <p>{formatDate(range.start)} → {formatDate(range.end)} · {nights} đêm · {guests} khách</p>
              <p>Nhận phòng từ {site.check_in_time}, trả phòng trước {site.check_out_time}.</p>
              <p className="border-t border-wood/10 pt-2 text-base">Tạm tính: <b className="text-forest">{formatVND(room.price * nights)}</b></p>
            </div>
            <FormField label="Ghi chú cho khách sạn (không bắt buộc)"><textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="VD: đến muộn, cần giường phụ…" /></FormField>
            <p className="text-wood">Yêu cầu sẽ được lễ tân xác nhận. Bạn có thể hủy khi đặt phòng còn ở trạng thái “Chờ xác nhận”.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}

function MyBookings({ setTab }) {
  const { stays, call } = usePortal()
  const [review, setReview] = useState(null)
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  const [images, setImages] = useState([])
  const [uploading, setUploading] = useState(false)

  const groups = useMemo(() => [
    ['Đang lưu trú', stays.filter((s) => s.status === 'checked_in')],
    ['Sắp tới', stays.filter((s) => ['pending', 'confirmed'].includes(s.status)).sort((a, b) => a.check_in.localeCompare(b.check_in))],
    ['Đã hoàn thành', stays.filter((s) => s.status === 'checked_out')],
    ['Đã hủy', stays.filter((s) => s.status === 'cancelled')],
  ].filter(([, l]) => l.length), [stays])

  const send = async (e) => {
    e.preventDefault()
    if (await call('my_review', { p_booking: review, p_rating: rating, p_comment: text, p_images: images }, 'Cảm ơn bạn đã đánh giá!')) {
      setReview(null); setText(''); setImages([]); setRating(5)
    }
  }

  if (!stays.length) return (
    <div className="card flex flex-col items-center gap-3 p-10 text-center"><p className="text-wood">Bạn chưa có đặt phòng nào.</p><button className="btn-primary" onClick={() => setTab('new')}>Đặt phòng ngay</button></div>
  )
  return (
    <div className="space-y-8">
      {groups.map(([title, list]) => (
        <section key={title} className="space-y-3">
          <h2 className="text-xl font-semibold text-forest">{title} <span className="text-sm font-normal text-wood">({list.length})</span></h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {list.map((s) => (
              <StayCard key={s.id} stay={s} actions={<>
                {s.status === 'pending' && <button className="btn-ghost" onClick={() => window.confirm('Hủy đặt phòng này?') && call('cancel_my_booking', { p_booking: s.id }, 'Đã hủy đặt phòng.')}>Hủy đặt phòng</button>}
                {['pending', 'confirmed'].includes(s.status) && <button className="btn-gold" onClick={() => setTab('invoices')}>Thanh toán</button>}
                {s.status === 'checked_out' && !s.reviewed && <button className="btn-gold" onClick={() => setReview(s.id)}><Star className="h-4 w-4" />Đánh giá kỳ nghỉ</button>}
                {s.status === 'checked_out' && s.reviewed && <span className="text-sm text-wood">Bạn đã đánh giá — cảm ơn bạn!</span>}
              </>} />
            ))}
          </div>
        </section>
      ))}
      <Modal open={!!review} onClose={() => setReview(null)} title="Đánh giá kỳ nghỉ"
        footer={<><button className="btn-ghost" onClick={() => setReview(null)}>Để sau</button><button form="review-form" className="btn-primary" disabled={uploading}>Gửi đánh giá</button></>}>
        <form id="review-form" onSubmit={send} className="space-y-3">
          <div className="flex gap-1" role="radiogroup" aria-label="Số sao">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} sao`} onClick={() => setRating(n)}><Star className={`h-8 w-8 ${n <= rating ? 'fill-gold text-gold' : 'text-wood/25'}`} /></button>)}
          </div>
          <FormField label="Cảm nhận của bạn"><textarea className="input" rows={4} required minLength={2} value={text} onChange={(e) => setText(e.target.value)} /></FormField>
          <ImageInput value={images} onChange={setImages} onBusy={setUploading} />
        </form>
      </Modal>
    </div>
  )
}

export default function BookingsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'new'
  const setTab = (k) => setParams(k === 'new' ? {} : { tab: k })
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-semibold text-forest">Lịch đặt phòng</h1><p className="text-wood">Xem lịch, đặt phòng mới và quản lý các phòng bạn đã đặt.</p></div>
        <Link to="/rooms" className="text-sm text-forest underline">Xem các loại phòng</Link>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'active' : 'bg-warm'}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'new' && <NewBooking onDone={() => setTab('mine')} />}
      {tab === 'mine' && <MyBookings setTab={setTab} />}
      {tab === 'invoices' && <PaymentsPanel />}
    </div>
  )
}
