import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { ROLE_HOME } from '../../utils/roles'
import Spinner from './Spinner'

// Chặn truy cập chưa đăng nhập hoặc sai vai trò (đưa về trang chủ của vai trò đó)
export default function ProtectedRoute({ roles, children }) {
  const { profile, role, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner full />
  if (!profile) return <Navigate to="/login" state={{ from: location }} replace />
  if (roles && !roles.includes(role)) return <Navigate to={ROLE_HOME[role]} replace />
  return children
}
