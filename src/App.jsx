import { Navigate, Route, Routes } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout'
import PortalLayout from './layouts/PortalLayout'
import AdminLayout from './layouts/AdminLayout'
import ProtectedRoute from './components/common/ProtectedRoute'
import AboutPage from './pages/public/AboutPage'
import RoomsPage from './pages/public/RoomsPage'
import ServicesPage from './pages/public/ServicesPage'
import OverviewPage from './pages/portal/OverviewPage'
import BookingsPage from './pages/portal/BookingsPage'
import PortalServicesPage from './pages/portal/ServicesPage'
import PortalProfilePage from './pages/portal/ProfilePage'
import LoginPage from './pages/auth/LoginPage'
import OwnerDashboard from './pages/dashboard/OwnerDashboard'
import ReceptionDashboard from './pages/reception/ReceptionDashboard'
import MyCleaningPage from './pages/housekeeping/MyCleaningPage'
import CheckoutsPage from './pages/reception/CheckoutsPage'
import CheckoutPage from './pages/portal/CheckoutPage'
import ModulePage from './pages/modules/ModulePage'
import ReportsPage from './pages/modules/ReportsPage'
import ProfilePage from './pages/modules/ProfilePage'
import SitePage from './pages/modules/SitePage'
import { MODULES } from './pages/modules/config'
import { useAuth } from './contexts/AuthContext'
import { ROLE_HOME, ROUTES } from './utils/roles'

// Trang riêng khai báo ở đây; các module quản lý còn lại cấu hình trong pages/modules/config.jsx
const PAGES = {
  ...Object.fromEntries(Object.keys(MODULES).map((k) => [k, <ModulePage key={k} name={k} />])),
  dashboard: <OwnerDashboard />,
  'my-cleaning': <MyCleaningPage />,
  reports: <ReportsPage />,
  profile: <ProfilePage />,
  site: <SitePage />,
  reception: <ReceptionDashboard />,
  checkouts: <CheckoutsPage />,
}

function AdminIndex() {
  const { role } = useAuth()
  return <Navigate to={ROLE_HOME[role]} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<AboutPage />} />
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/services" element={<ServicesPage />} />
      </Route>
      <Route path="/account" element={<PortalLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="services" element={<PortalServicesPage />} />
        <Route path="profile" element={<PortalProfilePage />} />
        <Route path="checkout" element={<CheckoutPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminIndex />} />
        {ROUTES.map((r) => (
          <Route key={r.path} path={r.path}
            element={<ProtectedRoute roles={r.roles}><div className="space-y-8">{PAGES[r.path]}
              {r.path === 'my-cleaning' && <ModulePage name="cleaning-photos" />}
              {['my-cleaning', 'my-tasks'].includes(r.path) && <ModulePage name="dept-requests" />}
              {Object.values(ROLE_HOME).includes(`/admin/${r.path}`) && <ModulePage name="announcements" />}
            </div></ProtectedRoute>} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
