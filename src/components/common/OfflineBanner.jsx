import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'

// Hiện thanh cảnh báo khi trình duyệt mất mạng
export default function OfflineBanner() {
  const online = useOnlineStatus()
  if (online) return null
  return (
    <div role="alert" className="flex items-center gap-2 bg-wood px-4 py-2 text-sm text-warm">
      <WifiOff className="h-4 w-4 shrink-0" />
      Mất kết nối mạng. Dữ liệu sẽ không được lưu cho tới khi có mạng trở lại.
    </div>
  )
}
