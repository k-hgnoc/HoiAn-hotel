const pad = (n) => String(n).padStart(2, '0')

// Ngày theo GIỜ ĐỊA PHƯƠNG dạng YYYY-MM-DD (không dùng toISOString vì bị lệch múi giờ UTC)
export const toISODate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISODate(new Date())
export const startOfToday = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()) }

// Số đêm giữa 2 ngày YYYY-MM-DD
export const nightsBetween = (checkIn, checkOut) =>
  Math.max(0, Math.round((new Date(checkOut) - new Date(checkIn)) / 864e5))

export const formatDateTime = (d) =>
  d ? new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—'

export function timeAgo(d) {
  if (!d) return '—'
  const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000)
  if (mins < 1) return 'Vừa xong'
  if (mins < 60) return `${mins} phút trước`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} giờ trước`
  return `${Math.floor(hours / 24)} ngày trước`
}
