import { supabase } from './supabase'

// Đổi trạng thái đặt phòng, chỉ khi đang ở trạng thái `from` (tránh 2 lễ tân xử lý trùng nhau).
// Trigger trong database tự lo phần còn lại (đồng bộ booking_details, trạng thái phòng...).
export async function setBookingStatus(id, from, to, extra = {}) {
  const { data, error } = await supabase
    .from('bookings').update({ status: to, ...extra })
    .eq('id', id).eq('status', from).select('id')
  if (error) throw error
  if (!data?.length) {
    throw new Error('Đặt phòng này đã được xử lý trước đó hoặc bạn không có quyền thay đổi. Danh sách sẽ được làm mới.')
  }
}

export const confirmBooking = (id) => setBookingStatus(id, 'pending', 'confirmed')

export function rejectBooking(booking, reason) {
  const text = reason.trim()
  const notes = text ? [booking.notes, `Lý do từ chối: ${text}`].filter(Boolean).join('\n') : booking.notes
  return setBookingStatus(booking.id, 'pending', 'cancelled', { notes })
}
