import { useAuth } from '../../contexts/AuthContext'
import { ROLE_LABELS } from '../../utils/roles'
import Lantern from '../../components/common/Lantern'

// Dashboard riêng của từng nhân viên sẽ làm ở Giai đoạn 3
export default function RoleHome({ title }) {
  const { profile, role } = useAuth()
  return (
    <div>
      <h1 className="text-2xl font-semibold text-forest">{title}</h1>
      <div className="card mt-6 flex items-center gap-5 p-8">
        <Lantern size={36} />
        <div><p className="font-medium">Xin chào {profile.full_name}</p>
          <p className="text-sm text-wood">Bạn đang đăng nhập với vai trò {ROLE_LABELS[role]}. Dashboard công việc cá nhân sẽ có ở Giai đoạn 3.</p></div>
      </div>
    </div>
  )
}
