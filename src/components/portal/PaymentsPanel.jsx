import { useState } from 'react'
import { QrCode } from 'lucide-react'
import { usePortal } from '../../contexts/PortalContext'
import { formatVND, formatDate } from '../../utils/format'

const { VITE_BANK_ID: bank, VITE_BANK_ACCOUNT: account, VITE_BANK_NAME: owner } = import.meta.env

function Qr({ amount, content, label }) {
  const [open, setOpen] = useState(false)
  if (!bank || !account) return <p className="text-sm text-wood">Thanh toán tại quầy lễ tân.</p>
  const src = `https://img.vietqr.io/image/${bank}-${account}-compact2.png?${new URLSearchParams({ amount, addInfo: content, accountName: owner || '' })}`
  return (
    <div>
      <button className="btn-gold" onClick={() => setOpen(!open)}><QrCode className="h-4 w-4" />{label || `Chuyển khoản ${formatVND(amount)}`}</button>
      {open && <div className="mt-3 space-y-1"><img src={src} alt="Mã QR chuyển khoản" className="w-60 rounded-lg border border-wood/15" /><p className="text-sm text-wood">Nội dung chuyển khoản: <b>{content}</b>. Lễ tân sẽ xác nhận sau khi nhận được tiền.</p></div>}
    </div>
  )
}

export default function PaymentsPanel() {
  const { stays, invoices } = usePortal()
  const unpaid = stays.filter((s) => ['pending', 'confirmed'].includes(s.status))
  return (
    <div className="space-y-6">
      {unpaid.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-forest">Đặt cọc / thanh toán trước</h2>
          {unpaid.map((s) => (
            <div key={s.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="text-sm"><p className="font-semibold text-forest">{s.code} · {s.rooms}</p><p className="text-wood">{formatDate(s.check_in)} – {formatDate(s.check_out)} · Tạm tính {formatVND(s.total)}</p></div>
              <Qr amount={s.total} content={s.code} />
            </div>
          ))}
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-forest">Lịch sử hóa đơn</h2>
        {!invoices.length && <p className="card p-6 text-center text-wood">Chưa có hóa đơn nào. Hóa đơn được lập khi bạn trả phòng.</p>}
        {invoices.map((i) => (
          <div key={i.code} className="card space-y-3 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-forest">Hóa đơn {i.code} · đặt phòng {i.booking}</p>
              <span className={`chip ${i.balance > 0 ? 'bg-gold-soft text-wood' : 'bg-forest/10 text-forest'}`}>{i.balance > 0 ? 'Còn nợ' : 'Đã thanh toán'}</span></div>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-ivory p-3 text-center">
              <div><p className="text-xs text-wood/70">Tổng</p><p className="font-semibold">{formatVND(i.total)}</p></div>
              <div><p className="text-xs text-wood/70">Đã trả</p><p className="font-semibold text-forest">{formatVND(i.paid)}</p></div>
              <div><p className="text-xs text-wood/70">Còn lại</p><p className="font-semibold">{formatVND(i.balance)}</p></div>
            </div>
            {i.payments.map((p) => <p key={p.id} className="flex justify-between text-wood"><span>{formatDate(p.at)}</span><span>{formatVND(p.amount)}</span></p>)}
            {i.balance > 0 && i.status !== 'cancelled' && <Qr amount={i.balance} content={i.code} />}
          </div>
        ))}
      </section>
    </div>
  )
}
