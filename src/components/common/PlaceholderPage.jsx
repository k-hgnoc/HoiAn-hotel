import { Hammer } from 'lucide-react'
import { ROUTES } from '../../utils/roles'

// Trang của các module sẽ làm ở Giai đoạn 4 (đường dẫn & phân quyền đã hoạt động)
export default function PlaceholderPage({ path }) {
  const item = ROUTES.find((r) => r.path === path)
  return (
    <div>
      <h1 className="text-2xl font-semibold text-forest">{item?.label}</h1>
      <div className="card mt-6 flex flex-col items-center gap-2 p-12 text-center">
        <Hammer className="h-8 w-8 text-gold" />
        <p className="font-medium">Module này sẽ được xây ở Giai đoạn 4</p>
        <p className="max-w-md text-sm text-wood">Route, menu và quyền truy cập đã sẵn sàng. Khi có schema.sql, trang này sẽ kết nối trực tiếp Supabase.</p>
      </div>
    </div>
  )
}
