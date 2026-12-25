import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

// Hộp thoại dùng chung: Esc / bấm nền để đóng, khóa cuộn trang, trên mobile trượt từ đáy
export default function Modal({ open, onClose, title, children, footer, size = 'md', busy = false }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow }
  }, [open, busy, onClose])

  if (!open) return null
  const width = size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`flex max-h-[92vh] w-full flex-col rounded-t-card bg-warm shadow-card outline-none sm:rounded-card ${width}`}>
        <div className="flex items-center gap-3 border-b border-wood/10 px-5 py-4">
          <h2 className="font-display text-xl font-semibold text-forest">{title}</h2>
          <button onClick={onClose} disabled={busy} aria-label="Đóng" className="ml-auto text-wood hover:text-forest disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-wood/10 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}
