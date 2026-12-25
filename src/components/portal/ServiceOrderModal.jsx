import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Minus, Plus } from 'lucide-react'
import FormField from '../common/FormField'
import Modal from '../common/Modal'
import Photo from '../common/Photo'
import { FOOD_CATEGORIES, SERVICE_CATEGORIES } from '../../utils/hotelInfo'
import { formatVND } from '../../utils/format'

// Chi tiết một món/dịch vụ + đặt. Có `onOrder` (trong cổng khách) thì đặt được ngay;
// không có (trang chung) thì chỉ xem và dẫn tới trang đặt.
export default function ServiceOrderModal({ service, onClose, canOrder = false, onOrder, onAddToCart, orderLink, orderLabel = 'Đặt dịch vụ này', hint }) {
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setQty(1); setNote('') }, [service?.id])
  if (!service) return null
  const isFood = FOOD_CATEGORIES.includes(service.category)
  const total = Number(service.price) * qty

  const order = async () => {
    setBusy(true)
    const ok = await onOrder(service, qty, note.trim())
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Modal open onClose={onClose} busy={busy} title={service.name}
      footer={onOrder ? <>
        <button className="btn-ghost" disabled={busy} onClick={onClose}>Đóng</button>
        {canOrder && isFood && onAddToCart && <button className="btn-ghost" disabled={busy} onClick={() => { onAddToCart(service, qty); onClose() }}>Thêm vào đơn</button>}
        <button className="btn-primary" disabled={!canOrder || busy} onClick={order}>{busy ? 'Đang gửi…' : isFood ? 'Đặt ngay' : 'Gửi yêu cầu'}</button>
      </> : <>
        <button className="btn-ghost" onClick={onClose}>Đóng</button>
        <Link to={orderLink} className="btn-primary">{orderLabel}</Link>
      </>}>
      <div className="space-y-4">
        <Photo src={service.images?.[0]} alt={service.name} className="aspect-[16/10] w-full rounded-card" />
        <div className="flex items-start justify-between gap-3">
          <div><span className="chip">{SERVICE_CATEGORIES[service.category] || service.category}</span>
            <p className="mt-2 text-sm leading-relaxed text-wood">{service.description || 'Chưa có mô tả.'}</p></div>
          <p className="whitespace-nowrap text-lg font-semibold text-forest">{Number(service.price) > 0 ? formatVND(service.price) : 'Miễn phí'}</p>
        </div>
        {onOrder && (
          <div className="space-y-3 border-t border-wood/10 pt-4">
            {!canOrder && <p className="rounded-lg bg-gold-soft/50 p-3 text-sm text-wood">{hint || 'Bạn có thể đặt sau khi nhận phòng.'}</p>}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-forest-900">Số lượng</span>
              <span className="flex items-center gap-2 rounded-full border border-wood/20 px-1">
                <button type="button" className="p-1.5 text-forest disabled:opacity-40" disabled={!canOrder || qty <= 1} onClick={() => setQty(qty - 1)} aria-label="Giảm"><Minus className="h-4 w-4" /></button>
                <b className="min-w-6 text-center">{qty}</b>
                <button type="button" className="p-1.5 text-forest disabled:opacity-40" disabled={!canOrder || qty >= 20} onClick={() => setQty(qty + 1)} aria-label="Tăng"><Plus className="h-4 w-4" /></button>
              </span>
            </div>
            <FormField label={isFood ? 'Ghi chú cho bếp' : 'Ghi chú'}><textarea className="input" rows={2} disabled={!canOrder} value={note} onChange={(e) => setNote(e.target.value)} placeholder={isFood ? 'VD: ít cay, không hành…' : 'VD: mang tới sau 15:00'} /></FormField>
            {Number(service.price) > 0 && <p className="flex justify-between font-semibold"><span>Tạm tính</span><span className="text-forest">{formatVND(total)}</span></p>}
          </div>
        )}
      </div>
    </Modal>
  )
}
