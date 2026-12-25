import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BedDouble, Minus, PhoneCall, Plus, ShoppingBasket, SprayCan, Utensils, LogOut } from 'lucide-react'
import FormField from '../../components/common/FormField'
import Photo from '../../components/common/Photo'
import StatusBadge from '../../components/common/StatusBadge'
import ServiceOrderModal from '../../components/portal/ServiceOrderModal'
import { useToast } from '../../components/common/Toast'
import { usePortal } from '../../contexts/PortalContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { formatVND } from '../../utils/format'
import { FOOD_CATEGORIES, SERVICE_CATEGORIES } from '../../utils/hotelInfo'

function NeedStay({ upcoming }) {
  return (
    <div className="card border-gold/50 bg-gold-soft/40 p-4 text-sm text-wood">
      Dịch vụ tại phòng chỉ gửi được khi bạn <b>đang lưu trú</b> (đã nhận phòng).
      {upcoming ? ' Bạn có thể xem trước thực đơn và dịch vụ bên dưới.' : ' Hãy đặt phòng để sử dụng dịch vụ; bạn vẫn có thể xem thực đơn.'}
    </div>
  )
}

/* ---------------- Đặt đồ ăn ---------------- */
function FoodTab({ cart, setCart, onOpen }) {
  const toast = useToast()
  const { services, current, upcoming, load } = usePortal()
  const [cat, setCat] = useState('all')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const menu = useMemo(() => services.filter((s) => FOOD_CATEGORIES.includes(s.category)), [services])
  const shown = cat === 'all' ? menu : menu.filter((s) => s.category === cat)
  const lines = menu.filter((s) => cart[s.id]).map((s) => ({ ...s, qty: cart[s.id] }))
  const total = lines.reduce((n, l) => n + l.qty * Number(l.price), 0)
  const setQty = (id, d) => setCart((c) => {
    const q = Math.min(20, Math.max(0, (c[id] || 0) + d))
    const next = { ...c }
    if (q) next[id] = q; else delete next[id]
    return next
  })

  const submit = async () => {
    setBusy(true)
    const results = await Promise.all(lines.map((l) => supabase.rpc('my_request', { p_booking: current.id, p_kind: 'order', p_service: l.id, p_qty: l.qty, p_note: note.trim() || null })))
    setBusy(false)
    const failed = results.find((r) => r.error)
    if (failed) toast.error(friendlyError(failed.error))
    else { toast.success('Đã gửi đơn! Bếp sẽ chuẩn bị và mang tới phòng của bạn.'); setCart({}); setNote('') }
    load()
  }

  const orders = (current?.requests || []).filter((q) => q.items?.length)

  return (
    <div className="space-y-6">
      {!current && <NeedStay upcoming={upcoming.length > 0} />}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap gap-2" role="tablist">
            {[['all', 'Tất cả'], ['food', 'Món ăn'], ['drink', 'Đồ uống']].map(([k, l]) => <button key={k} role="tab" aria-selected={cat === k} className={`tab ${cat === k ? 'active' : 'bg-warm'}`} onClick={() => setCat(k)}>{l}</button>)}
          </div>
          {!shown.length && <p className="card p-8 text-center text-wood">Chưa có món nào trong mục này.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.map((s) => (
              <article key={s.id} className="card flex overflow-hidden">
                <button type="button" onClick={() => onOpen(s)} className="flex w-28 shrink-0" aria-label={`Xem chi tiết ${s.name}`}><Photo src={s.images?.[0]} alt={s.name} className="h-full min-h-[7rem] w-full" /></button>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <button type="button" onClick={() => onOpen(s)} className="text-left font-semibold text-forest hover:underline">{s.name}</button>
                  <p className="line-clamp-2 text-xs text-wood">{s.description}</p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="text-sm font-medium">{formatVND(s.price)}</span>
                    {current && (cart[s.id]
                      ? <span className="flex items-center gap-2 rounded-full border border-wood/20 px-1">
                          <button className="p-1.5 text-forest" onClick={() => setQty(s.id, -1)} aria-label={`Giảm ${s.name}`}><Minus className="h-4 w-4" /></button>
                          <b className="min-w-4 text-center text-sm">{cart[s.id]}</b>
                          <button className="p-1.5 text-forest" onClick={() => setQty(s.id, 1)} aria-label={`Thêm ${s.name}`}><Plus className="h-4 w-4" /></button>
                        </span>
                      : <button className="btn-primary px-3 py-1.5" onClick={() => setQty(s.id, 1)}><Plus className="h-4 w-4" />Thêm</button>)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside className="space-y-4 self-start lg:sticky lg:top-24">
          <section className="card space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-forest"><ShoppingBasket className="h-5 w-5" />Đơn của bạn</h2>
            {!lines.length && <p className="text-sm text-wood">{current ? 'Chưa chọn món nào. Bấm “Thêm” để bắt đầu.' : 'Đặt món sau khi nhận phòng.'}</p>}
            <ul className="divide-y divide-wood/10 text-sm">{lines.map((l) => <li key={l.id} className="flex justify-between gap-2 py-2"><span>{l.name} × {l.qty}</span><span>{formatVND(l.qty * l.price)}</span></li>)}</ul>
            {lines.length > 0 && <>
              <p className="flex justify-between border-t border-wood/10 pt-3 font-semibold"><span>Tạm tính</span><span className="text-forest">{formatVND(total)}</span></p>
              <FormField label="Ghi chú cho bếp"><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: ít cay, không hành…" /></FormField>
              <button className="btn-primary w-full" disabled={busy} onClick={submit}>{busy ? 'Đang gửi…' : 'Gửi đơn tới bếp'}</button>
              <p className="text-xs text-wood">Tiền món được cộng vào hóa đơn khi bạn trả phòng.</p>
            </>}
          </section>
        </aside>
      </div>

      {current && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-forest">Đơn đã gọi</h2>
          {!orders.length && <p className="text-sm text-wood">Bạn chưa gọi món nào trong kỳ lưu trú này.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {orders.map((q) => (
              <div key={q.id} className="card space-y-2 p-4 text-sm">
                <div className="flex items-center justify-between"><span className="text-wood">{q.note || 'Đơn món'}</span><StatusBadge kind="request" value={q.status} /></div>
                {q.items.map((i, k) => <p key={k} className="flex items-center justify-between"><span>{i.name} × {i.qty}</span><StatusBadge kind="kitchen" value={i.progress} /></p>)}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/* ---------------- Dịch vụ phòng ---------------- */
const CLEAN_KINDS = ['Dọn phòng đầy đủ', 'Thay khăn & ga giường', 'Dọn nhà vệ sinh', 'Đổ rác & bổ sung vật dụng']
const CLEAN_TIMES = ['Ngay bây giờ', 'Trong 30 phút tới', 'Trong 1 giờ tới', 'Khi tôi ra ngoài']

function RoomTab({ onOpen }) {
  const { services, current, upcoming, call } = usePortal()
  const [kinds, setKinds] = useState([CLEAN_KINDS[0]])
  const [when, setWhen] = useState(CLEAN_TIMES[0])
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const [qty, setQty] = useState({})
  const [busy, setBusy] = useState(false)
  const extras = useMemo(() => services.filter((s) => !FOOD_CATEGORIES.includes(s.category)), [services])
  const history = (current?.requests || []).filter((q) => !q.items?.length)

  const toggle = (k) => setKinds((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]))
  const sendClean = async (e) => {
    e.preventDefault()
    if (!kinds.length) return
    setBusy(true)
    const detail = `${kinds.join(', ')} · ${when}${note.trim() ? ` · ${note.trim()}` : ''}`
    if (await call('my_request', { p_booking: current.id, p_kind: 'cleaning', p_note: detail }, 'Đã gửi yêu cầu dọn phòng. Nhân viên sẽ đến theo thời gian bạn chọn.')) setNote('')
    setBusy(false)
  }
  const sendReception = async (e) => {
    e.preventDefault()
    if (await call('my_request', { p_booking: current.id, p_kind: 'reception', p_note: msg.trim() || null }, 'Đã gửi tới lễ tân.')) setMsg('')
  }
  const disabled = !current

  return (
    <div className="space-y-6">
      {disabled && <NeedStay upcoming={upcoming.length > 0} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={sendClean} className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-forest"><SprayCan className="h-5 w-5" />Yêu cầu dọn phòng</h2>
          <fieldset className="space-y-2" disabled={disabled}>
            <legend className="mb-1 text-sm font-medium text-forest-900">Bạn muốn dọn gì?</legend>
            <div className="flex flex-wrap gap-2">{CLEAN_KINDS.map((k) => <button type="button" key={k} onClick={() => toggle(k)} aria-pressed={kinds.includes(k)} className={`rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-50 ${kinds.includes(k) ? 'border-forest bg-forest text-warm' : 'border-wood/25 text-wood hover:bg-wood-soft'}`}>{k}</button>)}</div>
          </fieldset>
          <FormField label="Thời gian mong muốn"><select className="input" value={when} onChange={(e) => setWhen(e.target.value)} disabled={disabled}>{CLEAN_TIMES.map((t) => <option key={t}>{t}</option>)}</select></FormField>
          <FormField label="Ghi chú thêm (không bắt buộc)"><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} disabled={disabled} placeholder="VD: tôi đang ngủ trưa, hãy dọn sau 15:00" /></FormField>
          <button className="btn-primary w-full" disabled={disabled || busy || !kinds.length}>Gửi yêu cầu dọn phòng</button>
        </form>

        <div className="space-y-6">
          <form onSubmit={sendReception} className="card space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-forest"><PhoneCall className="h-5 w-5" />Gọi lễ tân</h2>
            <textarea className="input" rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} disabled={disabled} placeholder="Bạn cần hỗ trợ gì? (không bắt buộc)" aria-label="Nội dung gửi lễ tân" />
            <button className="btn-gold w-full" disabled={disabled}>Gửi lễ tân</button>
          </form>
          <div className="card flex items-center justify-between gap-3 p-5">
            <div><h2 className="flex items-center gap-2 text-lg font-semibold text-forest"><LogOut className="h-5 w-5" />Trả phòng</h2><p className="text-sm text-wood">Xem hóa đơn tạm tính và gửi yêu cầu.</p></div>
            <Link to="/account/checkout" className="btn-ghost">Xem hóa đơn và trả phòng</Link>
          </div>
        </div>
      </div>

      {extras.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-forest">Vật dụng & tiện ích</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {extras.map((s) => (
              <article key={s.id} className="card flex flex-col gap-2 p-4">
                <span className="chip w-fit">{SERVICE_CATEGORIES[s.category] || s.category}</span>
                <button type="button" onClick={() => onOpen(s)} className="text-left font-semibold text-forest hover:underline">{s.name}</button>
                <p className="text-xs text-wood">{s.description}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <span className="text-sm font-medium">{Number(s.price) > 0 ? formatVND(s.price) : 'Miễn phí'}</span>
                  <span className="flex gap-2">
                    <input type="number" min={1} max={20} aria-label={`Số lượng ${s.name}`} className="input w-16" disabled={disabled} value={qty[s.id] || 1} onChange={(e) => setQty({ ...qty, [s.id]: Number(e.target.value) })} />
                    <button className="btn-primary px-3" disabled={disabled} onClick={() => call('my_request', { p_booking: current.id, p_kind: 'order', p_service: s.id, p_qty: qty[s.id] || 1 }, `Đã gửi yêu cầu: ${s.name}.`)}>Yêu cầu</button>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {current && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-forest">Yêu cầu đã gửi</h2>
          {!history.length && <p className="text-sm text-wood">Chưa có yêu cầu nào.</p>}
          <ul className="card divide-y divide-wood/10">{history.map((q) => <li key={q.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><span>{q.note}</span><StatusBadge kind="request" value={q.status} /></li>)}</ul>
        </section>
      )}
    </div>
  )
}

export default function ServicesPage() {
  const toast = useToast()
  const { services, current, upcoming, call } = usePortal()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'room' ? 'room' : 'food'
  const [cart, setCart] = useState({})
  const [detail, setDetail] = useState(null)

  // Mở sẵn món/dịch vụ khi tới từ trang chung (?item=<id>)
  const itemId = params.get('item')
  useEffect(() => {
    if (!itemId || !services.length) return
    const s = services.find((x) => x.id === itemId)
    if (s) setDetail(s)
    setParams(s && !FOOD_CATEGORIES.includes(s.category) ? { tab: 'room' } : {}, { replace: true })
  }, [itemId, services, setParams])

  const addToCart = (s, n) => { setCart((c) => ({ ...c, [s.id]: Math.min(20, (c[s.id] || 0) + n) })); toast.success(`Đã thêm ${s.name} vào đơn.`) }
  const order = (s, qty, note) => call('my_request', { p_booking: current.id, p_kind: 'order', p_service: s.id, p_qty: qty, p_note: note || null },
    FOOD_CATEGORIES.includes(s.category) ? `Đã gửi đơn ${s.name} tới bếp.` : `Đã gửi yêu cầu: ${s.name}.`)

  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-semibold text-forest">Dịch vụ</h1><p className="text-wood">Gọi món từ bếp khách sạn hoặc yêu cầu dịch vụ ngay tại phòng của bạn.</p></div>
      <div className="grid max-w-md grid-cols-2 gap-2 rounded-full bg-warm p-1 shadow-card" role="tablist">
        <button role="tab" aria-selected={tab === 'food'} onClick={() => setParams({})} className={`tab flex items-center justify-center gap-2 ${tab === 'food' ? 'active' : ''}`}><Utensils className="h-4 w-4" />Đặt đồ ăn</button>
        <button role="tab" aria-selected={tab === 'room'} onClick={() => setParams({ tab: 'room' })} className={`tab flex items-center justify-center gap-2 ${tab === 'room' ? 'active' : ''}`}><BedDouble className="h-4 w-4" />Dịch vụ phòng</button>
      </div>
      {tab === 'food' ? <FoodTab cart={cart} setCart={setCart} onOpen={setDetail} /> : <RoomTab onOpen={setDetail} />}
      <ServiceOrderModal service={detail} onClose={() => setDetail(null)} canOrder={!!current} onOrder={order} onAddToCart={addToCart}
        hint={upcoming.length ? 'Bạn có thể đặt sau khi nhận phòng.' : 'Hãy đặt phòng để sử dụng dịch vụ này.'} />
    </div>
  )
}
