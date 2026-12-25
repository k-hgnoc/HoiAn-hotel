import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import { useToast } from '../../components/common/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { must } from './CrudPage'

const WORK = { online: '🟢 Đang nhận món', busy: '🟠 Quá tải', break: '🍱 Nghỉ trưa', offline: '⚪ Ngoại tuyến' }
const COLS = { waiting: 'Mới đến', accepted: 'Đã xác nhận', preparing: 'Đang chế biến', done: 'Chờ giao', delivered: 'Đã giao', rejected: 'Từ chối' }
const time = (t) => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

export default function KitchenPage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState([])
  const [menu, setMenu] = useState([])
  const [work, setWork] = useState('offline')
  const [tab, setTab] = useState('waiting')

  const load = useCallback(async () => {
    if (!supabase) return
    const [o, m, me] = await Promise.all([
      supabase.from('service_details').select('*, service:services(name, images), request:service_requests!inner(department, status, description, room:rooms(code))')
        .eq('request.department', 'kitchen').neq('request.status', 'cancelled').order('created_at', { ascending: false }).limit(200),
      supabase.from('services').select('id, name, stock').in('category', ['food', 'drink']).order('name'),
      supabase.from('employees').select('work_status').eq('profile_id', profile.id).maybeSingle(),
    ])
    if (o.error || m.error) return toast.error(friendlyError(o.error || m.error))
    setRows(o.data); setMenu(m.data); if (me.data) setWork(me.data.work_status)
  }, [profile.id])
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load])

  const act = async (fn) => {
    try { await fn() } catch (e) { toast.error(friendlyError(e, e.message)) }
    load()
  }
  const rpc = async (name, args) => { const { error } = await supabase.rpc(name, args); if (error) throw error }
  const update = (r, data) => act(() => must(supabase.from('service_details').update(data).eq('id', r.id)))
  const accept = (r) => update(r, { kitchen_status: 'accepted', accepted_by: profile.id, accepted_at: new Date().toISOString() })
  const reject = (r) => { const why = window.prompt('Lý do từ chối (vd: hết nguyên liệu)'); if (why) update(r, { kitchen_status: 'rejected', reject_reason: why }) }
  const count = (r, n) => update(r, { done_qty: n, kitchen_status: n >= r.quantity ? 'done' : 'preparing' })

  return (
    <div className="space-y-4">
      <PageHeader title="Bếp – Nhận và chế biến món" actions={<>
        <select className="input w-52" value={work} onChange={(e) => act(() => rpc('set_work_status', { p_status: e.target.value }))}>
          {Object.entries(WORK).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button className="btn-ghost" onClick={load}>Làm mới</button>
      </>} />
      {['break', 'offline'].includes(work) && <p className="rounded-lg bg-gold-soft p-3 text-sm text-wood">Bạn đang {work === 'break' ? 'nghỉ trưa' : 'ngoại tuyến'}. Chuyển sang “Đang nhận món” để nhận đơn mới.</p>}
      <div className="flex flex-wrap gap-2">{Object.entries(COLS).map(([k, l]) => (
        <button key={k} className={tab === k ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab(k)}>{l} ({rows.filter((r) => r.kitchen_status === k).length})</button>
      ))}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.filter((r) => r.kitchen_status === tab).map((r) => (
        <article key={r.id} className="card space-y-2 p-4">
          {r.service?.images?.[0] && <img src={r.service.images[0]} alt={r.service.name} className="h-32 w-full rounded-lg object-cover" />}
          <h2 className="text-lg font-semibold text-forest">{r.service?.name} × {r.quantity}</h2>
          <p className="text-sm">Phòng {r.request?.room?.code} · gọi lúc {time(r.created_at)}{r.accepted_at && ` · nhận lúc ${time(r.accepted_at)}`}</p>
          <p className="text-sm text-wood">Ghi chú: {r.note || r.request?.description || 'không có'}</p>
          {r.reject_reason && <p className="text-sm text-red-700">Lý do: {r.reject_reason}</p>}
          <p className="text-sm">Đã làm <b>{r.done_qty}/{r.quantity}</b> phần</p>
          <div className="flex flex-wrap gap-2">
            {tab === 'waiting' && <><button className="btn-primary" disabled={!['online', 'busy'].includes(work)} onClick={() => accept(r)}>Xác nhận nhận món</button><button className="btn-ghost" onClick={() => reject(r)}>Từ chối</button></>}
            {tab === 'accepted' && <button className="btn-primary" onClick={() => update(r, { kitchen_status: 'preparing' })}>Bắt đầu nấu</button>}
            {tab === 'preparing' && <><button className="btn-ghost" disabled={r.done_qty < 1} onClick={() => count(r, r.done_qty - 1)}>− 1</button><button className="btn-ghost" onClick={() => count(r, r.done_qty + 1)}>+ 1 phần</button><button className="btn-primary" onClick={() => count(r, r.quantity)}>Xong tất cả</button></>}
            {tab === 'done' && <button className="btn-primary" onClick={() => update(r, { kitchen_status: 'delivered' })}>Đã giao phục vụ</button>}
          </div>
        </article>
      ))}</div>
      {!rows.some((r) => r.kitchen_status === tab) && <p className="card p-6 text-center text-sm text-wood">Không có món ở mục này.</p>}
      <section className="card space-y-2 p-4">
        <h2 className="text-lg font-semibold text-forest">Số phần còn lại trong ngày</h2>
        {menu.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-2 text-sm">
            <span>{m.name} {m.stock === 0 && <b className="text-red-700">(Hết món)</b>}</span>
            <span className="flex items-center gap-2">
              <input key={m.stock} type="number" min="0" className="input w-24" defaultValue={m.stock ?? ''} placeholder="∞"
                onBlur={(e) => { const n = e.target.value === '' ? null : Number(e.target.value); if (n !== m.stock) act(() => rpc('set_stock', { p_service: m.id, p_stock: n })) }} />
              <button className="btn-ghost" onClick={() => act(() => rpc('set_stock', { p_service: m.id, p_stock: 0 }))}>Báo hết</button>
            </span>
          </div>
        ))}
      </section>
    </div>
  )
}
