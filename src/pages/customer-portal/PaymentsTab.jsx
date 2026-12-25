import { useEffect, useState } from 'react'
import { supabase } from '../../services/supabase'
import { formatVND, formatDate } from '../../utils/format'

const { VITE_BANK_ID: bank, VITE_BANK_ACCOUNT: account, VITE_BANK_NAME: owner } = import.meta.env

function Qr({ amount, content }) {
  const [open, setOpen] = useState(false)
  if (!bank || !account) return <p className="text-sm text-wood">Thanh toán tại quầy lễ tân.</p>
  const src = `https://img.vietqr.io/image/${bank}-${account}-compact2.png?${new URLSearchParams({ amount, addInfo: content, accountName: owner || '' })}`
  return <div>
    <button className="btn-gold" onClick={() => setOpen(!open)}>Chuyển khoản {formatVND(amount)}</button>
    {open && <><img src={src} alt="Mã QR chuyển khoản" className="mt-2 w-64" /><p className="text-sm text-wood">Lễ tân sẽ xác nhận sau khi nhận được tiền.</p></>}
  </div>
}

export default function PaymentsTab() {
  const [invoices, setInvoices] = useState([])
  const [stays, setStays] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([supabase.rpc('my_payments'), supabase.rpc('my_stays')]).then(([a, b]) => {
      if (a.error || b.error) return setError('Không tải được dữ liệu. Kiểm tra đã chạy upgrade_v4.sql.')
      setInvoices(a.data); setStays(b.data)
    })
  }, [])
  const upcoming = stays.filter((s) => ['pending', 'confirmed'].includes(s.status))
  return (
    <div className="space-y-3">
      {error && <p className="text-red-700">{error}</p>}
      {upcoming.map((s) => <div key={s.id} className="card space-y-2 p-4"><p>Đặt trước {s.code} · {s.rooms}</p><Qr amount={s.total} content={s.code} /></div>)}
      <h2 className="text-xl font-semibold text-forest">Lịch sử hóa đơn</h2>
      {!invoices.length && <p className="text-wood">Chưa có hóa đơn.</p>}
      {invoices.map((i) => <div key={i.code} className="card space-y-2 p-4 text-sm">
        <p className="font-semibold">{i.code} · đặt phòng {i.booking}</p>
        <p>Tổng {formatVND(i.total)} · Đã trả {formatVND(i.paid)} · Còn {formatVND(i.balance)}</p>
        {i.payments.map((p) => <p key={p.id} className="text-wood">{formatDate(p.at)}: {formatVND(p.amount)}</p>)}
        {i.balance > 0 && i.status !== 'cancelled' && <Qr amount={i.balance} content={i.code} />}
      </div>)}
    </div>
  )
}
