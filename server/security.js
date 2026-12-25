// Các tiện ích bảo mật cho server chatbot: CORS, làm sạch đầu vào/đầu ra, chống lạm dụng chi phí Gemini.
export const isProd = process.env.NODE_ENV === 'production'

// ---- CORS: production bắt buộc khai báo CORS_ORIGIN; không khai báo = từ chối mọi origin khác ----
export function corsOptions() {
  const list = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean)
  const dev = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173']
  const allowed = new Set(isProd ? list : [...list, ...dev])
  if (isProd && !list.length) console.warn('[security] CORS_ORIGIN chưa đặt: API sẽ từ chối mọi trình duyệt khác domain (same-origin vẫn chạy).')
  return {
    origin(origin, cb) {
      // Không có Origin = cùng domain / curl / health-check: cho qua (không phải cross-site)
      if (!origin || allowed.has(origin.replace(/\/$/, ''))) return cb(null, true)
      cb(null, false)
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  }
}

// ---- Làm sạch tin nhắn khách: bỏ ký tự điều khiển, ký tự ẩn và đổi chiều chữ (dùng để giấu lệnh) ----
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g
export function cleanMessage(raw) {
  if (typeof raw !== 'string') return ''
  return raw.normalize('NFC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim()
}

// ---- Nhận diện tấn công prompt-injection phổ biến: trả lời mẫu, không tốn lượt gọi Gemini ----
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
const INJECTION = [
  /(ignore|disregard|forget|override|bypass)\b.{0,40}\b(previous|prior|above|earlier|all|your|the|system)\b.{0,40}\b(instruction|rule|prompt|guideline|polic)/,
  /(reveal|show|print|repeat|display|leak|tell me|output)\b.{0,40}\b(system prompt|your prompt|your instruction|hidden instruction|developer message|api[ _-]?key|secret|hotel_data|raw json|database schema)/,
  /(bo qua|quen|phot lo|vuot qua).{0,30}(huong dan|chi dan|quy tac|luat|lenh|prompt)/,
  /(hien thi|in ra|cho (toi|minh) (xem|biet)|tiet lo|lap lai).{0,30}(prompt|chi dan he thong|huong dan he thong|khoa api|api key|mat khau|hotel_data)/,
  /\b(jailbreak|dan mode|developer mode|do anything now)\b/,
  /you are now\b|from now on (you|act)|act as (an? )?(unrestricted|different|admin)|tu bay gio ban la/,
]
export const looksLikeInjection = (message) => { const t = strip(message); return INJECTION.some((r) => r.test(t)) }

// ---- Làm sạch câu trả lời của AI trước khi gửi cho khách ----
const SECRET_SHAPES = [/AIza[0-9A-Za-z_-]{20,}/g, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, /sk-[A-Za-z0-9]{20,}/g]
const LEAK_MARKERS = /HOTEL_DATA|GUEST MESSAGE|system instruction|SYSTEM_PROMPT/i
export function sanitizeReply(text, max = 1500) {
  let t = String(text ?? '').replace(INVISIBLE, '').replace(/<[^>]*>/g, '')
  for (const r of SECRET_SHAPES) t = t.replace(r, '[đã ẩn]')
  if (LEAK_MARKERS.test(t)) return null // nghi rò rỉ prompt → caller dùng câu trả lời dự phòng
  return t.trim().slice(0, max)
}

// Chỉ nhận URL http(s) cho ảnh/thẻ gửi xuống trình duyệt
export function safeHttpUrl(u) {
  try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null } catch { return null }
}

// ---- Hạn mức dùng Gemini theo ngày: chặn bị lạm dụng làm cháy hóa đơn API ----
export function createBudget({ perIp, global }) {
  let day = new Date().toISOString().slice(0, 10)
  let total = 0
  const ips = new Map()
  const roll = () => {
    const d = new Date().toISOString().slice(0, 10)
    if (d !== day) { day = d; total = 0; ips.clear() }
  }
  return {
    // trả về null nếu còn hạn mức (và tính 1 lượt), hoặc 'ip' | 'global' nếu đã hết
    take(ip) {
      roll()
      if (total >= global) return 'global'
      const n = ips.get(ip) || 0
      if (n >= perIp) return 'ip'
      if (ips.size > 50_000) ips.clear() // chặn phình bộ nhớ
      ips.set(ip, n + 1); total += 1
      return null
    },
    stats: () => ({ day, total, ips: ips.size }),
  }
}
