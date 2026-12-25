import { useCallback, useEffect, useState } from 'react'
import CheckoutBill, { formatTime } from '../../components/common/CheckoutBill'
import { usePortal } from '../../contexts/PortalContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'

export default function CheckoutPage() {
  const { call } = usePortal()
  const [data, setData] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data: d, error: e } = await supabase.rpc('my_checkouts')
    if (e) setError(friendlyError(e))
    else { setData(d); setError('') }
  }, [])
  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  const run = async (fn, args, message) => {
    setBusy(true)
    if (await call(fn, args, message)) { setNote(''); await load() }
    setBusy(false)
  }

  if (error) return <p className="card p-5 text-red-700">{error}</p>
  if (!data) return <p className="text-wood">Đang tải…</p>

  const { current, requests } = data
  const pending = requests.find((r) => r.status === 'pending')
  const done = requests.filter((r) => r.status === 'completed')

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold text-forest">Trả phòng</h1>
      {!current && <p className="card p-5 text-wood">Bạn không có phòng nào đang ở.</p>}
      {current && (
        <section className="card space-y-4 p-5">
          <CheckoutBill bill={current} />
          {pending ? (
            <div className="space-y-2 rounded-lg bg-gold-soft/50 p-4 text-sm">
              <p className="font-medium">Đã gửi tới lễ tân và chủ khách sạn lúc {formatTime(pending.created_at)}. Vui lòng chờ xác nhận.</p>
              <button className="btn-ghost" disabled={busy} onClick={() => run('cancel_checkout', { p_id: pending.id }, 'Đã hủy yêu cầu trả phòng.')}>Hủy yêu cầu</button>
            </div>
          ) : (
            <div className="space-y-2">
              <textarea className="input" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Ghi chú trả phòng" placeholder="Ghi chú (giờ rời đi, cần hỗ trợ hành lý…)" />
              <button className="btn-primary w-full" disabled={busy} onClick={() => run('request_checkout', { p_booking: current.booking_id, p_note: note }, 'Đã gửi yêu cầu trả phòng.')}>Gửi yêu cầu trả phòng</button>
            </div>
          )}
        </section>
      )}
      {done.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-forest">Đã trả phòng</h2>
          {done.map((r) => (
            <details key={r.id} className="card p-4">
              <summary className="cursor-pointer text-sm font-medium">{r.bill.code}, trả lúc {formatTime(r.handled_at)}</summary>
              <div className="pt-3"><CheckoutBill bill={r.bill} /></div>
            </details>
          ))}
        </section>
      )}
    </div>
  )
}
