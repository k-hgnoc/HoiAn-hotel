// Đổi lỗi Supabase/Postgres thành câu tiếng Việt thân thiện.
const VIETNAMESE = /[ạảãàáâậầấẩẫăắằặẳẵẹẻẽèéêềếệểễịỉĩìíọỏõòóôộồốổỗơớờợởỡụủũùúưựừứửữỵỷỹỳýđ]/i

export function friendlyError(error, fallback = 'Có lỗi xảy ra. Vui lòng thử lại.') {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Mất kết nối mạng. Kiểm tra internet rồi thử lại.'
  if (!error) return fallback
  const code = error.code
  const msg = error.message || ''

  if (code === '23P01' || /exclusion_violation|no_double_booking/i.test(msg)) {
    return 'Phòng đã có người đặt trong khoảng thời gian này'
  }
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    return 'Không kết nối được máy chủ. Kiểm tra internet rồi thử lại.'
  }
  // Thông báo tiếng Việt do chính database (RPC/trigger) ném ra thì hiển thị nguyên văn
  if (VIETNAMESE.test(msg)) return msg
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Bạn không có quyền thực hiện thao tác này.'
  }
  if (code === '23505') return 'Dữ liệu bị trùng với bản ghi đã có.'
  if (code === '23503') return 'Dữ liệu đang được sử dụng ở nơi khác nên không thể thay đổi.'
  if (code === '23514') return 'Dữ liệu nhập vào không hợp lệ. Vui lòng kiểm tra lại.'
  return fallback
}
