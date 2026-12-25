import 'dotenv/config'
import crypto from 'node:crypto'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { askGemini, geminiConfigured, GeminiError } from './gemini.js'
import { buildContext, detectIntents, db, loaders } from './context.js'
import { corsOptions, cleanMessage, looksLikeInjection, sanitizeReply, safeHttpUrl, createBudget, isProd } from './security.js'

const PORT = Number(process.env.PORT || process.env.CHATBOT_PORT || 8787)
const MAX_MESSAGE = 500          // ký tự tối đa mỗi tin nhắn
const MAX_HISTORY = 8            // số lượt (tin nhắn) gần nhất gửi kèm Gemini
const MAX_CONVERSATIONS = 2000
const CONVERSATION_TTL = 60 * 60_000

const app = express()
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1)
else if (isProd) console.warn('[security] Chạy production sau reverse proxy (Render/Railway/Nginx...) thì đặt TRUST_PROXY=1, nếu không giới hạn tốc độ sẽ tính theo IP của proxy.')
app.disable('x-powered-by')
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })) // API JSON: CSP/HSTS/nosniff/... mặc định của helmet
app.use(cors(corsOptions()))
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
app.use(express.json({ limit: '4kb', strict: true, type: 'application/json' }))

// Hạn mức gọi Gemini theo ngày (mỗi IP và toàn hệ thống) — chống lạm dụng làm phát sinh chi phí
const budget = createBudget({
  perIp: Number(process.env.CHATBOT_IP_DAILY_LIMIT) || 150,
  global: Number(process.env.CHATBOT_DAILY_LIMIT) || 3000,
})

// ---- Lịch sử hội thoại trong bộ nhớ (MVP). Mất khi restart server; xem README mục Giới hạn ----
const conversations = new Map() // id -> { turns: [{role,text}], t, lastUser }
const idOk = (s) => typeof s === 'string' && /^[\w-]{8,64}$/.test(s)
function getConversation(id) {
  const now = Date.now()
  if (conversations.size > MAX_CONVERSATIONS) {
    for (const [k, v] of conversations) if (now - v.t > CONVERSATION_TTL) conversations.delete(k)
    if (conversations.size > MAX_CONVERSATIONS) conversations.clear()
  }
  let c = conversations.get(id)
  if (!c || now - c.t > CONVERSATION_TTL) c = { turns: [], t: now, lastUser: '' }
  conversations.set(id, c)
  return c
}

// Trần chung cho mọi route /api (kể cả health) để chống quét/flood
app.use('/api', rateLimit({
  windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ success: false, code: 'rate_limited', reply: 'Quá nhiều yêu cầu, vui lòng thử lại sau.', suggestions: [] }),
}))

const limiter = rateLimit({
  windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ success: false, code: 'rate_limited', reply: 'Bạn gửi tin hơi nhanh, vui lòng đợi một chút rồi thử lại nhé. / You are sending messages too fast, please wait a moment.', suggestions: [] }),
})

// Câu trả lời dự phòng khi Gemini lỗi: vẫn cho khách thông tin liên hệ thật từ database
async function fallbackReply(code) {
  let h = null
  try { if (db) h = await loaders.hotel() } catch { /* bỏ qua */ }
  const contact = [h?.phone && `ĐT: ${h.phone}`, h?.email && `Email: ${h.email}`].filter(Boolean).join(' · ')
  const times = h ? ` Giờ nhận phòng ${h.check_in_time}, trả phòng ${h.check_out_time}.` : ''
  const why = code === 'rate_limited' ? 'Trợ lý đang quá tải' : 'Trợ lý đang tạm thời không phản hồi được'
  return `${why}, bạn vui lòng thử lại sau ít phút nhé.${times}${contact ? ` Bạn cũng có thể liên hệ lễ tân: ${contact}.` : ''}`
}

// Health-check công khai chỉ trả "ok"; trạng thái cấu hình chi tiết ghi ở log khi khởi động
app.get('/api/chatbot/health', (_req, res) => res.json({ ok: true }))

app.post('/api/chatbot/message', limiter, async (req, res) => {
  if (!req.is('application/json')) return res.status(415).json({ success: false, code: 'bad_request', reply: 'Yêu cầu không hợp lệ.', suggestions: [] })
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}
  const message = cleanMessage(body.message)
  if (!message) return res.status(400).json({ success: false, code: 'empty_message', reply: 'Bạn hãy nhập câu hỏi nhé.', suggestions: [] })
  if (message.length > MAX_MESSAGE) return res.status(400).json({ success: false, code: 'too_long', reply: `Tin nhắn quá dài (tối đa ${MAX_MESSAGE} ký tự). Bạn hãy rút gọn giúp mình nhé.`, suggestions: [] })

  const conversationId = idOk(body.conversationId) ? body.conversationId : crypto.randomUUID()

  // Cố tình đòi lộ prompt/khóa API/bỏ qua luật: trả lời mẫu ngay, không gọi Gemini
  if (looksLikeInjection(message)) {
    return res.json({ success: true, reply: 'Mình chỉ có thể hỗ trợ thông tin về khách sạn và du lịch Hội An thôi nhé. Bạn muốn hỏi về phòng, dịch vụ hay địa điểm ăn uống, tham quan nào?', suggestions: ['Các loại phòng', 'Quán ăn ngon gần đây', 'Lịch trình 1 ngày ở Hội An'], cards: [], conversationId })
  }

  const over = budget.take(req.ip)
  if (over) {
    console.warn('[chatbot] hết hạn mức ngày:', over)
    return res.status(429).json({ success: false, code: 'daily_limit', reply: await fallbackReply('rate_limited'), suggestions: [], conversationId })
  }
  const convo = getConversation(conversationId)

  try {
    const intents = detectIntents(message, convo.lastUser)
    const { data, places, roomTypes } = await buildContext(intents)
    const out = await askGemini({ history: convo.turns.slice(-MAX_HISTORY), message, data })
    const safeText = sanitizeReply(out.reply)
    if (!safeText) throw new GeminiError('invalid_response')
    out.reply = safeText

    // Thẻ được dựng từ database theo id; id AI tự bịa ra sẽ bị loại bỏ
    const placeMap = new Map(places.map((p) => [p.id, p]))
    const roomMap = new Map(roomTypes.map((r) => [r.id, r]))
    const cards = [
      ...[...new Set(out.place_ids || [])].map((id) => placeMap.get(id)).filter(Boolean).slice(0, 4).map((p) => ({
        kind: 'place', id: p.id, category: p.category, name: p.name, description: p.description, address: p.address,
        priceRange: p.price_range, distance: p.distance_from_hotel, openingHours: p.opening_hours,
        reason: p.recommendation_reason, image: safeHttpUrl(p.images?.[0]), verified: p.is_verified,
      })),
      ...[...new Set(out.room_ids || [])].map((id) => roomMap.get(id)).filter(Boolean).slice(0, 3).map((r) => ({
        kind: 'room', id: r.id, name: r.name, description: r.description, price: r.base_price, maxGuests: r.max_guests, amenities: r.amenities || [],
      })),
    ]
    const suggestions = (out.suggestions || []).filter((s) => typeof s === 'string' && s.trim()).map((s) => sanitizeReply(s, 60)).filter(Boolean).slice(0, 3)

    convo.turns.push({ role: 'user', text: message }, { role: 'model', text: out.reply })
    convo.turns = convo.turns.slice(-MAX_HISTORY * 2)
    convo.lastUser = message
    convo.t = Date.now()

    res.json({ success: true, reply: out.reply, suggestions, cards, conversationId })
  } catch (e) {
    const code = e instanceof GeminiError ? e.code : 'server_error'
    console.error('[chatbot]', code, e?.cause?.message || e?.message || e)
    const status = code === 'rate_limited' ? 429 : code === 'not_configured' ? 503 : 502
    res.status(status).json({ success: false, code, reply: await fallbackReply(code), suggestions: [], conversationId })
  }
})

// Lỗi parse JSON / body quá lớn
app.use((err, _req, res, _next) => {
  const tooBig = err?.type === 'entity.too.large'
  res.status(tooBig ? 413 : 400).json({ success: false, code: tooBig ? 'too_large' : 'bad_request', reply: 'Yêu cầu không hợp lệ.', suggestions: [] })
})

app.use('/api', (_req, res) => res.status(404).json({ success: false, code: 'not_found', reply: 'Không tìm thấy.', suggestions: [] }))

const server = app.listen(PORT, () => {
  console.log(`[chatbot] http://localhost:${PORT}  gemini=${geminiConfigured ? 'ok' : 'THIẾU GEMINI_API_KEY'}  supabase=${db ? 'ok' : 'THIẾU SUPABASE_URL/ANON_KEY'}  env=${isProd ? 'production' : 'development'}`)
})
// Chống Slowloris: không cho client giữ kết nối mở quá lâu khi chưa gửi xong
server.headersTimeout = 10_000
server.requestTimeout = 15_000
process.on('unhandledRejection', (e) => console.error('[chatbot] unhandledRejection', e?.message || e))
