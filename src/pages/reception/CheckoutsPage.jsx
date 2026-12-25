import { useCallback, useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import CheckoutBill, { formatTime } from '../../components/common/CheckoutBill'
import { useToast } from '../../components/common/Toast'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'

const TABS = { pending: 'Chờ giải quyết', completed: 'Đã trả phòng', cancelled: 'Đã hủy' }
const METHODS = { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Thẻ', later: 'Thu sau (ghi nợ)' }

export default function CheckoutsPage() {
  const toast = useToast()
  const [list, setList] = useState(null)
  const [tab, setTab] = useState('pending')
  const [openId, setOpenId] = useState(null)
  const [method, setMethod] = useState('cash')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase) return setError('Cần kết nối Supabase để xem yêu cầu trả phòng.')
    const { data, error: e } = await supabase.rpc('checkout_list')
    if (e) setError(friendlyError(e))
    else { setList(data); setError('') }
  }, [])
  useEffect(() => {
    load()
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [load])

  const run = async (fn, args, message) => {
    setBusy(true)
    const { error: e } = await supabase.rpc(fn, args)
    if (e) toast.error(friendlyError(e))
    else toast.success(message)
    await load()
    window.dispatchEvent(new Event('checkout-changed'))
    setBusy(false)
  }

  if (error) return <p className="card p-5 text-red-700">{error}</p>
  if (!list) return <p className="text-wood">Đang tải…</p>

  const shown = list.filter((r) => r.status === tab)
  const open = shown.find((r) => r.id === openId) || shown[0]

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-forest print:hidden">Trả phòng</h1>
      <div className="flex flex-wrap gap-2 print:hidden">
        {Object.entries(TABS).map(([k, label]) => (
          <button key={k} className={k === tab ? 'btn-primary' : 'btn-ghost'} aria-pressed={k === tab} onClick={() => setTab(k)}>
            {label} ({list.filter((r) => r.status === k).length})
          </button>
        ))}
      </div>
      {!shown.length && <p className="card p-6 text-center text-wood">{tab === 'pending' ? 'Chưa có khách nào yêu cầu trả phòng.' : 'Chưa có dữ liệu.'}</p>}
      {open && (
        <div className="grid items-start gap-4 lg:grid-cols-5">
          <ul className="card divide-y divide-wood/10 print:hidden lg:col-span-2">
            {shown.map((r) => (
              <li key={r.id}>
                <button className={`w-full px-4 py-3 text-left text-sm ${r.id === open.id ? 'bg-gold-soft/50' : ''}`} onClick={() => setOpenId(r.id)}>
                  <span className="block font-semibold text-forest">{r.bill.rooms.map((x) => x.code).join(', ')}: {r.bill.guest}</span>
                  <span className="text-wood">Gửi lúc {formatTime(r.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
          <section className="card space-y-4 p-5 lg:col-span-3">
            <CheckoutBill bill={open.bill} />
            <div className="border-t border-wood/15 pt-3 text-sm text-wood">
              <p>Khách yêu cầu lúc {formatTime(open.created_at)}</p>
              {open.note && <p>Ghi chú: {open.note}</p>}
              {open.handled_at && <p>Xử lý lúc {formatTime(open.handled_at)}{open.handler ? ` bởi ${open.handler}` : ''}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {open.status === 'pending' && <>
                <select className="input w-auto" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Hình thức thanh toán">
                  {Object.entries(METHODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                <button className="btn-primary" disabled={busy} onClick={() => window.confirm(`Xác nhận trả phòng cho ${open.bill.guest}?`) && run('complete_checkout', { p_id: open.id, p_method: method === 'later' ? null : method }, 'Đã trả phòng và lập hóa đơn.')}>Xác nhận trả phòng</button>
                <button className="btn-ghost" disabled={busy} onClick={() => window.confirm('Từ chối yêu cầu này?') && run('cancel_checkout', { p_id: open.id }, 'Đã từ chối yêu cầu.')}>Từ chối</button>
              </>}
              <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" />In hóa đơn</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
