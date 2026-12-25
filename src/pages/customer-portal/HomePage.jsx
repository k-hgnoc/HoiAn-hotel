import { useEffect, useState } from 'react'
import Lantern from '../../components/common/Lantern'
import FormField from '../../components/common/FormField'
import Modal from '../../components/common/Modal'
import { useToast } from '../../components/common/Toast'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { formatVND, formatDate } from '../../utils/format'
import { statusLabel } from '../../utils/status'
import { safeUrl } from '../../utils/security'

const today = new Date().toLocaleDateString('sv-SE')

export function Reviews() {
  const [list, setList] = useState([])
  useEffect(() => { supabase?.from('reviews').select('id, guest_name, rating, comment, images, reply').order('created_at', { ascending: false }).limit(6).then(({ data }) => setList(data || [])) }, [])
  return list.length > 0 && <section className="grid gap-4 md:grid-cols-3">{list.map((r) => <article key={r.id} className="card space-y-2 p-4 text-sm">
    <p className="font-medium">{r.guest_name} <span className="text-gold">{'★'.repeat(r.rating)}</span></p>
    <p>{r.comment}</p>
    <div className="flex gap-1">{r.images.map((u) => <a key={u} href={safeUrl(u)} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="h-16 w-16 rounded object-cover" /></a>)}</div>
    {r.reply && <p className="text-wood">Khách sạn: {r.reply}</p>}
  </article>)}</section>
}

export default function HomePage({ member = false }) {
  const toast = useToast()
  const [s, setS] = useState({ check_in: today, check_out: '', guests: 2 })
  const [rooms, setRooms] = useState(null)
  const [room, setRoom] = useState(null)
  const [guest, setGuest] = useState({ full_name: '', phone: '', email: '', notes: '' })
  const [code, setCode] = useState('')
  const [look, setLook] = useState({ code: '', phone: '' })
  const [found, setFound] = useState(null)
  const [busy, setBusy] = useState(false)

  const call = (fn, args, done) => async (e) => {
    e.preventDefault()
    if (!supabase) return toast.info('Chế độ demo: hãy điền .env để đặt phòng.')
    setBusy(true)
    const { data, error } = await supabase.rpc(fn, args())
    setBusy(false)
    if (error) return toast.error(friendlyError(error))
    done(data)
  }
  const params = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`p_${k}`, v]))
  const search = call('get_available_rooms', () => params(s), setRooms)
  const book = call(member ? 'book_my_room' : 'submit_booking_request', () => params({ room_id: room.room_id, ...s, ...(member ? { notes: guest.notes } : guest) }),
    (d) => { setCode(d[0].booking_code); setRoom(null); setRooms(null) })
  const lookup = call('lookup_booking', () => params(look), (d) => setFound(d[0] || false))

  const field = (obj, set, k, label, type = 'text', extra = {}) => (
    <FormField label={label}>
      <input className="input" type={type} value={obj[k]} onChange={(e) => { set({ ...obj, [k]: e.target.value }); if (obj === s) setRooms(null) }} {...extra} />
    </FormField>
  )

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <section>
        <Lantern size={44} />
        <h1 className="mt-4 max-w-xl text-4xl font-semibold text-forest">Một mái nhà nhỏ giữa phố cổ Hội An</h1>
      </section>
      <form onSubmit={search} className="card grid items-end gap-3 p-5 sm:grid-cols-4">
        {field(s, setS, 'check_in', 'Ngày nhận', 'date', { required: true, min: today })}
        {field(s, setS, 'check_out', 'Ngày trả', 'date', { required: true, min: s.check_in })}
        {field(s, setS, 'guests', 'Số khách', 'number', { required: true, min: 1 })}
        <button className="btn-primary" disabled={busy}>Tìm phòng</button>
      </form>
      {code && <p role="status" className="card p-5">Đã gửi yêu cầu đặt phòng. Mã của bạn: <b>{code}</b> (lưu lại để tra cứu).</p>}
      {rooms && (rooms.length ? <div className="grid gap-4 md:grid-cols-3">{rooms.map((r) => (
        <article key={r.room_id} className="card space-y-2 p-5">
          {r.image_url && <img src={r.image_url} alt={r.room_name} className="h-40 w-full rounded-lg object-cover" />}
          <h2 className="text-xl font-semibold text-forest">{r.room_name}</h2>
          <p className="text-sm text-wood">{r.type_name} · tối đa {r.capacity} khách · {r.amenities?.join(', ')}</p>
          <p className="font-medium">{formatVND(r.price)} / đêm</p>
          <button className="btn-gold" onClick={() => setRoom(r)}>Đặt phòng</button>
        </article>
      ))}</div> : <p className="text-wood">Không còn phòng phù hợp trong thời gian này.</p>)}
      <form onSubmit={lookup} className="card grid items-end gap-3 p-5 sm:grid-cols-3">
        {field(look, setLook, 'code', 'Mã đặt phòng', 'text', { required: true })}
        {field(look, setLook, 'phone', 'Số điện thoại', 'tel', { required: true })}
        <button className="btn-ghost" disabled={busy}>Tra cứu</button>
        {found === false && <p className="text-sm">Không tìm thấy đặt phòng.</p>}
        {found && <p className="text-sm sm:col-span-3">{found.booking_code}: {statusLabel('booking', found.booking_status)} · {found.room_name} · {formatDate(found.check_in)} – {formatDate(found.check_out)} · {formatVND(found.total_estimated)}</p>}
      </form>
      <Modal open={!!room} title={`Đặt ${room?.room_name}`} onClose={() => setRoom(null)} busy={busy}>
        <form onSubmit={book} className="space-y-3">
          {!member && <>
          {field(guest, setGuest, 'full_name', 'Họ tên', 'text', { required: true })}
          {field(guest, setGuest, 'phone', 'Điện thoại', 'tel', { required: true })}
          {field(guest, setGuest, 'email', 'Email', 'email')}
          </>}
          {field(guest, setGuest, 'notes', 'Ghi chú')}
          <button className="btn-primary w-full" disabled={busy}>Gửi yêu cầu</button>
        </form>
      </Modal>
    </div>
  )
}
