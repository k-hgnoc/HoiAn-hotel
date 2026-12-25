// Dữ liệu mẫu chỉ dùng khi CHƯA cấu hình Supabase (chế độ demo).
const days = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(); d.setDate(d.getDate() - (13 - i))
  const base = [3.2, 4.1, 2.8, 5.4, 6.2, 7.5, 4.9, 3.6, 4.4, 5.1, 6.8, 7.9, 5.5, 6.1]
  return { date: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }), revenue: base[i] * 1e6 }
})

export const DEMO_DASHBOARD = {
  stats: {
    totalRooms: 12, occupied: 7, available: 3, cleaning: 2, reserved: 0, maintenance: 0,
    guests: 16, bookingsToday: 4, revenueToday: 6100000, revenueMonth: 74200000,
  },
  revenueSeries: days,
  roomStatus: [
    { name: 'Đang ở', value: 7 }, { name: 'Trống', value: 3 },
    { name: 'Cần vệ sinh', value: 2 },
  ],
  recentBookings: [
    { id: 1, code: 'HA-2412-001', guest: 'Nguyễn Minh Anh', room: 'P.201', checkIn: new Date(), status: 'confirmed' },
    { id: 2, code: 'HA-2412-002', guest: 'Trần Quốc Bảo', room: 'P.105', checkIn: new Date(), status: 'checked_in' },
    { id: 3, code: 'HA-2412-003', guest: 'Lê Thu Hà', room: 'P.302', checkIn: new Date(), status: 'pending' },
    { id: 4, code: 'HA-2412-004', guest: 'Sarah Johnson', room: 'P.202', checkIn: new Date(), status: 'confirmed' },
  ],
  pendingTasks: [
    { id: 1, title: 'Dọn phòng 105 sau check-out', priority: 'high', status: 'pending' },
    { id: 2, title: 'Bổ sung nước suối khu sảnh', priority: 'medium', status: 'in_progress' },
    { id: 3, title: 'Kiểm tra điều hòa phòng 302', priority: 'high', status: 'pending' },
  ],
}
