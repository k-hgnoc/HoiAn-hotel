import { Loader2 } from 'lucide-react'
import Modal from './Modal'

// Hộp xác nhận cho thao tác quan trọng. `children` dùng để chèn thêm ô nhập (vd. lý do).
export default function ConfirmDialog({
  open, title, message, children, confirmLabel = 'Xác nhận', cancelLabel = 'Hủy bỏ',
  danger = false, busy = false, onConfirm, onCancel,
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} busy={busy}
      footer={(
        <>
          <button className="btn-ghost" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button onClick={onConfirm} disabled={busy}
            className={danger ? 'btn bg-red-700 text-warm hover:bg-red-800' : 'btn-primary'}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {confirmLabel}
          </button>
        </>
      )}>
      {message && <p className="text-sm">{message}</p>}
      {children}
    </Modal>
  )
}
