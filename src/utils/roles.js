import {
  LayoutDashboard, BedDouble, Users, CalendarCheck, ConciergeBell, BellRing, ChefHat,
  SprayCan, ClipboardList, LogOut, UserCog, Receipt, BarChart3, ScrollText, Settings, DoorOpen, Layers, Globe,
} from 'lucide-react'

export const ROLES = {
  owner: 'owner',
  receptionist: 'receptionist',
  housekeeping: 'housekeeping',
  service: 'service',
  kitchen: 'kitchen',
  customer: 'customer',
}

export const ROLE_LABELS = {
  owner: 'Chủ khách sạn',
  receptionist: 'Lễ tân',
  housekeeping: 'Nhân viên vệ sinh',
  service: 'Nhân viên phục vụ',
  kitchen: 'Nhân viên bếp',
  customer: 'Khách hàng',
}

// Mỗi vai trò có một trang chủ riêng
export const ROLE_HOME = {
  owner: '/admin/dashboard',
  receptionist: '/admin/reception',
  housekeeping: '/admin/my-cleaning',
  service: '/admin/my-tasks',
  kitchen: '/admin/kitchen',
  customer: '/account',
}

const { owner: O, receptionist: R, housekeeping: H, service: S, kitchen: K } = ROLES

// Nguồn duy nhất cho menu VÀ route: menu chỉ hiện mục đúng quyền, route chặn URL trái quyền.
export const ROUTES = [
  { path: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, roles: [O] },
  { path: 'reception', label: 'Lễ tân', icon: DoorOpen, roles: [O, R] },
  { path: 'checkouts', label: 'Trả phòng', icon: LogOut, roles: [O, R] },
  { path: 'bookings', label: 'Đặt phòng', icon: CalendarCheck, roles: [O, R] },
  { path: 'rooms', label: 'Phòng', icon: BedDouble, roles: [O, R] },
  { path: 'room-types', label: 'Loại phòng', icon: Layers, roles: [O] },
  { path: 'customers', label: 'Khách hàng', icon: Users, roles: [O, R] },
  { path: 'service-requests', label: 'Yêu cầu dịch vụ', icon: BellRing, roles: [O, R] },
  { path: 'services', label: 'Dịch vụ & thực đơn', icon: ConciergeBell, roles: [O] },
  { path: 'kitchen', label: 'Bếp', icon: ChefHat, roles: [O, K] },
  { path: 'cleaning', label: 'Vệ sinh phòng', icon: SprayCan, roles: [O, R] },
  { path: 'my-cleaning', label: 'Công việc vệ sinh', icon: SprayCan, roles: [H] },
  { path: 'my-tasks', label: 'Công việc của tôi', icon: ClipboardList, roles: [S] },
  { path: 'tasks', label: 'Phân công công việc', icon: ClipboardList, roles: [O] },
  { path: 'invoices', label: 'Hóa đơn & thanh toán', icon: Receipt, roles: [O, R] },
  { path: 'expenses', label: 'Chi phí', icon: Receipt, roles: [O] },
  { path: 'reviews', label: 'Đánh giá & góp ý', icon: ScrollText, roles: [O, R] },
  { path: 'site', label: 'Trang chung', icon: Globe, roles: [O] },
  { path: 'reports', label: 'Báo cáo', icon: BarChart3, roles: [O] },
  { path: 'employees', label: 'Nhân viên & tài khoản', icon: UserCog, roles: [O] },
  { path: 'audit-logs', label: 'Nhật ký hoạt động', icon: ScrollText, roles: [O] },
  { path: 'settings', label: 'Cấu hình hệ thống', icon: Settings, roles: [O] },
  { path: 'profile', label: 'Hồ sơ của tôi', icon: UserCog, roles: [O, R, H, S, K] },
]

export const menuForRole = (role) => ROUTES.filter((r) => r.roles.includes(role))
