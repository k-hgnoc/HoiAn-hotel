// Nhãn + tông màu cho mọi trạng thái trong hệ thống (dùng chung với StatusBadge)
export const TONES = {
  forest: 'bg-forest/10 text-forest',
  solid: 'bg-forest text-warm',
  gold: 'bg-gold-soft text-wood',
  wood: 'bg-wood-soft text-wood',
  red: 'bg-red-100 text-red-800',
  neutral: 'bg-wood/10 text-wood',
}

export const STATUS = {
  room: {
    available: ['Trống', 'forest'], reserved: ['Đã đặt', 'gold'], occupied: ['Đang ở', 'solid'],
    cleaning: ['Cần vệ sinh', 'wood'], maintenance: ['Bảo trì', 'red'],
  },
  booking: {
    pending: ['Chờ xác nhận', 'gold'], confirmed: ['Đã xác nhận', 'forest'], checked_in: ['Đang ở', 'solid'],
    checked_out: ['Đã trả phòng', 'wood'], cancelled: ['Đã hủy', 'red'],
  },
  cleaning: {
    pending: ['Chờ vệ sinh', 'gold'], in_progress: ['Đang vệ sinh', 'forest'],
    awaiting_inspection: ['Chờ kiểm tra', 'wood'], cleaned: ['Đã vệ sinh', 'solid'],
  },
  task: {
    pending: ['Chưa làm', 'gold'], in_progress: ['Đang làm', 'forest'], done: ['Hoàn thành', 'solid'], cancelled: ['Đã hủy', 'red'],
  },
  request: {
    pending: ['Mới', 'gold'], in_progress: ['Đang xử lý', 'forest'], completed: ['Hoàn thành', 'solid'], cancelled: ['Đã hủy', 'red'],
  },
  kitchen: {
    waiting: ['Chờ làm', 'gold'], preparing: ['Đang chế biến', 'forest'], done: ['Đã xong', 'wood'], delivered: ['Đã giao', 'solid'],
  },
  priority: { low: ['Thấp', 'neutral'], medium: ['Vừa', 'gold'], high: ['Cao', 'red'] },
  source: { counter: ['Tại quầy', 'neutral'], online: ['Trực tuyến', 'forest'] },
  incident: { open: ['Đang mở', 'gold'], in_progress: ['Đang xử lý', 'forest'], resolved: ['Đã xử lý', 'solid'] },
}

export const REQUEST_TYPE_LABELS = {
  food: 'Đồ ăn', drink: 'Đồ uống', cleaning: 'Dọn phòng', luggage: 'Hành lý', supplies: 'Vật dụng', other: 'Khác',
}

export const statusLabel = (kind, value) => STATUS[kind]?.[value]?.[0] ?? value
