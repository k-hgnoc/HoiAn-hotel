import { formatDate, formatVND } from '../../utils/format'

export const formatTime = (v) => (v ? new Date(v).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const STATUS = { pending: 'chưa phục vụ', in_progress: 'đang phục vụ' }

// Phiếu hóa đơn dùng chung cho khách, lễ tân và chủ
export default function CheckoutBill({ bill }) {
  const row = (label, value, strong) => (
    <div className={`flex justify-between gap-4 ${strong ? 'text-base font-semibold text-forest' : ''}`}><span>{label}</span><span className="tabular-nums">{value}</span></div>
  )
  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="text-lg font-semibold text-forest">{bill.guest}</p>
        <p className="text-wood">{bill.phone} · Đặt phòng {bill.code}{bill.invoice_code ? ` · Hóa đơn ${bill.invoice_code}` : ''}</p>
        <p className="text-wood">Ở từ {formatDate(bill.check_in)} đến {formatDate(bill.check_out)} · {bill.guests} khách</p>
      </div>
      <div className="space-y-1 border-t border-wood/15 pt-3">
        <p className="font-medium">Tiền phòng</p>
        {bill.rooms.map((r) => <div key={r.code}>{row(`${r.code} ${r.name}: ${r.nights} đêm × ${formatVND(r.price)}`, formatVND(r.nights * r.price))}</div>)}
      </div>
      <div className="space-y-1 border-t border-wood/15 pt-3">
        <p className="font-medium">Dịch vụ đã dùng</p>
        {!bill.services.length && <p className="text-wood">Không dùng dịch vụ.</p>}
        {bill.services.map((s, i) => <div key={i}>{row(`${s.name} × ${s.qty} (${formatTime(s.at)}${STATUS[s.status] ? `, ${STATUS[s.status]}` : ''})`, formatVND(s.qty * s.price))}</div>)}
      </div>
      <div className="space-y-1 border-t border-wood/15 pt-3">
        {row('Tiền phòng', formatVND(bill.room_charge))}
        {row('Tiền dịch vụ', formatVND(bill.service_charge))}
        {Number(bill.discount) > 0 && row('Giảm giá', `−${formatVND(bill.discount)}`)}
        {row('Tổng tiền', formatVND(bill.total), true)}
        {row('Đã trả / đặt cọc', formatVND(bill.paid))}
        {row('Còn phải thu', formatVND(bill.balance), true)}
      </div>
    </div>
  )
}
