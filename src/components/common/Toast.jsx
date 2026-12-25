import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CheckCircle2, box: 'border-forest/30 bg-warm text-forest-900', iconCls: 'text-forest' },
  error: { icon: AlertCircle, box: 'border-red-200 bg-red-50 text-red-900', iconCls: 'text-red-700' },
  info: { icon: Info, box: 'border-gold/50 bg-warm text-forest-900', iconCls: 'text-gold' },
}

// Bọc App một lần (main.jsx), sau đó dùng: const toast = useToast(); toast.success('...')
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const idRef = useRef(0)

  const remove = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), [])
  const push = useCallback((type, message) => {
    const id = ++idRef.current
    setItems((list) => [...list.slice(-3), { id, type, message }])
    setTimeout(() => remove(id), type === 'error' ? 6000 : 4000)
  }, [remove])

  const api = useMemo(() => ({
    success: (m) => push('success', m),
    error: (m) => push('error', m),
    info: (m) => push('info', m),
  }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
        {items.map((t) => {
          const s = STYLES[t.type]
          const Icon = s.icon
          return (
            <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card border px-4 py-3 text-sm shadow-card ${s.box}`}>
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.iconCls}`} />
              <p className="flex-1">{t.message}</p>
              <button onClick={() => remove(t.id)} aria-label="Đóng thông báo" className="text-wood/70 hover:text-wood">
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast phải được dùng bên trong <ToastProvider>.')
  return ctx
}
