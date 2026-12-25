// Tiện ích bảo mật phía trình duyệt. Lưu ý: kiểm tra ở client chỉ giúp trải nghiệm tốt hơn;
// lớp bảo vệ thật nằm ở database (RLS, upgrade_v7_security.sql) và server.

/** Chỉ cho phép liên kết http(s). Chặn javascript:, data:, vbscript:... (chống XSS qua href). */
export function safeUrl(u) {
  if (typeof u !== 'string') return undefined
  try {
    const x = new URL(u, window.location.origin)
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : undefined
  } catch { return undefined }
}

const IMAGE_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** Trả về thông báo lỗi tiếng Việt nếu ảnh không hợp lệ, hoặc null nếu ổn. */
export function imageProblem(file) {
  if (!file || !IMAGE_EXT[file.type]) return 'Chỉ nhận ảnh JPG, PNG hoặc WEBP.'
  if (file.size > MAX_IMAGE_BYTES) return 'Ảnh quá lớn (tối đa 5MB).'
  return null
}
/** Đuôi file lấy từ loại MIME đã kiểm tra, không dùng tên file do người dùng đặt. */
export const imageExt = (file) => IMAGE_EXT[file.type] || 'jpg'

/** Quy tắc mật khẩu khi ĐĂNG KÝ / ĐỔI mật khẩu: ≥ 8 ký tự, có cả chữ và số. */
export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Mật khẩu tối thiểu 8 ký tự.'
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu cần có cả chữ và số.'
  if (/^(.)\1+$/.test(pw) || /^(12345678|password|matkhau)/i.test(pw)) return 'Mật khẩu quá dễ đoán.'
  return null
}

// ---- Chặn bấm đăng nhập liên tục (làm chậm thử mật khẩu từ giao diện) ----
// Thử sai 5 lần → khóa 30 giây, mỗi đợt sau gấp đôi (tối đa 15 phút). Lưu trong sessionStorage.
const KEY = 'hoian_login_guard'
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || { fails: 0, until: 0, rounds: 0 } } catch { return { fails: 0, until: 0, rounds: 0 } } }
const write = (s) => { try { sessionStorage.setItem(KEY, JSON.stringify(s)) } catch { /* bỏ qua */ } }
export const loginGuard = {
  /** Số giây còn phải chờ (0 = được thử). */
  waitSeconds() { return Math.max(0, Math.ceil((read().until - Date.now()) / 1000)) },
  fail() {
    const s = read(); s.fails += 1
    if (s.fails >= 5) { s.fails = 0; s.rounds += 1; s.until = Date.now() + Math.min(15 * 60_000, 30_000 * 2 ** (s.rounds - 1)) }
    write(s)
  },
  reset() { write({ fails: 0, until: 0, rounds: 0 }) },
}
