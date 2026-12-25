import { AlertTriangle, RefreshCw } from 'lucide-react'
export default function ErrorState({ message, onRetry }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <AlertTriangle className="h-8 w-8 text-gold" />
      <p className="max-w-md text-sm">{message}</p>
      {onRetry && <button className="btn-primary" onClick={onRetry}><RefreshCw className="h-4 w-4" /> Thử lại</button>}
    </div>
  )
}
