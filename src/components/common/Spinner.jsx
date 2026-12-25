import { Loader2 } from 'lucide-react'
export default function Spinner({ full = false, label = 'Đang tải…' }) {
  return (
    <div className={`flex items-center justify-center gap-2 text-forest ${full ? 'min-h-screen' : 'py-16'}`}>
      <Loader2 className="h-5 w-5 animate-spin" /> <span className="text-sm">{label}</span>
    </div>
  )
}
