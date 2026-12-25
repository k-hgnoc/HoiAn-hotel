import { createClient } from '@supabase/supabase-js'
import { HOTEL } from '../src/utils/hotelInfo.js'

// Chỉ dùng khóa ANON + RLS: chatbot chỉ đọc được dữ liệu công khai (phòng, dịch vụ, nội dung trang chung, khuyến mãi, địa điểm).
// KHÔNG dùng service_role, KHÔNG đọc khách hàng/đặt phòng/hóa đơn.
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
export const db = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null

const TTL = 60_000
const cache = new Map()
async function cached(name, load) {
  const hit = cache.get(name)
  if (hit && Date.now() - hit.t < TTL) return hit.v
  const v = await load()
  cache.set(name, { t: Date.now(), v })
  return v
}
const rows = async (q) => { const { data, error } = await q; if (error) throw error; return data || [] }

const loaders = {
  hotel: () => cached('hotel', async () => {
    const { data } = await db.from('site_content').select('value').eq('key', 'general').maybeSingle()
    const v = data?.value || {}
    const pick = (k) => (v[k] && String(v[k]).trim()) || null
    return {
      name: HOTEL.name,
      about: pick('about_text'),
      address: pick('address'),
      phone: pick('phone'),
      email: pick('email'),
      check_in_time: pick('check_in_time') || HOTEL.checkInTime,
      check_out_time: pick('check_out_time') || HOTEL.checkOutTime,
      // Chính sách do chủ nhập ở Admin > Trang chung > "Thông tin cho trợ lý AI"
      policies: {
        breakfast: pick('ai_breakfast'), laundry: pick('ai_laundry'), transport: pick('ai_transport'),
        facilities: pick('ai_facilities'), booking_policy: pick('ai_booking_policy'),
        cancellation_policy: pick('ai_cancellation_policy'), other: pick('ai_other'),
      },
    }
  }),
  room_types: () => cached('room_types', () => rows(
    db.from('room_types').select('id, name, description, base_price, max_guests, amenities').order('base_price'))),
  services: () => cached('services', () => rows(
    db.from('services').select('name, category, price, description').eq('is_active', true).order('category'))),
  promotions: () => cached('promotions', () => rows(
    db.from('promotions').select('title, badge, description, code, ends_on').order('sort_order').limit(5))),
  places: () => cached('places', () => rows(
    db.from('local_places')
      .select('id, category, name, description, address, price_range, distance_from_hotel, opening_hours, tags, recommendation_reason, images, is_verified')
      .order('sort_order').limit(60))),
}

// ---- Nhận diện ý định bằng từ khóa (không tốn thêm lượt gọi AI) ----
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
const RULES = {
  rooms: /phong|room|gia\b|price|giuong|\bbed|suite|tien nghi|amenit|may lanh|bao nhieu nguoi|sleeps?|ngu\b|stay/,
  hotel: /dich vu|service|an sang|breakfast|giat|laundry|don phong|dua don|dua ra|xe\b|transport|taxi|shuttle|grab|hanh ly|luggage|tien ich|facilit|wifi|nhan phong|tra phong|check.?in|check.?out|huy|cancel|dat phong|booking|dat coc|deposit|chinh sach|polic|khach san|hotel|dia chi|address|lien he|contact|o dau|where|gioi thieu|khuyen mai|promo|uu dai|offer/,
  food: /\ban\b|\ban gi|\bnom\b|eat|food|dinner|lunch|brunch|mon |quan|nha hang|restaurant|cao lau|com ga|banh mi|mi quang|ca phe|cafe|coffee|tra\b|tea|do uong|drink|chay\b|vegetarian|vegan|dac san|specialt|dish|hungry|doi\b/,
  tourism: /tham quan|diem den|du lich|attraction|visit|sightsee|see\b|lich trinh|itinerar|plan|tour|choi|pho co|ancient|chua cau|bridge|cho dem|night market|an bang|bai bien|beach|tra que|cam thanh|dua|chup anh|photo|mua sam|shopping|giai tri|entertain|hoat dong|activit|trai nghiem|experience|gia dinh|family|tre em|kid|child|ngay\b|day\b|buoi|half.?day|weekend/,
}
const FOOD_CATS = ['restaurant', 'cafe', 'specialty']
const SIGHT_CATS = ['attraction', 'activity']
const PROMO = /khuyen mai|promo|uu dai|offer|discount|giam gia/

export function detectIntents(message, previousUserMessage = '') {
  const hit = (t) => Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, r.test(strip(t))]))
  let intents = hit(message)
  // Câu hỏi nối tiếp rất ngắn ("còn rẻ hơn thì sao?") → dùng ngữ cảnh câu trước
  if (!Object.values(intents).some(Boolean) && previousUserMessage && message.length < 60) intents = hit(previousUserMessage)
  return { ...intents, promo: PROMO.test(strip(message)) }
}

// Chỉ lấy dữ liệu cần cho câu hỏi này (tối thiểu hóa dữ liệu gửi Gemini).
export async function buildContext(intents) {
  if (!db) return { data: { note: 'Database is not configured.' }, places: [], roomTypes: [] }
  const want = {
    hotel: true,
    room_types: intents.rooms,
    services: intents.hotel || intents.rooms,
    promotions: intents.promo,
    places: intents.food || intents.tourism,
  }
  const names = Object.keys(want).filter((k) => want[k])
  const results = await Promise.allSettled(names.map((k) => loaders[k]()))
  const data = {}
  const failed = []
  names.forEach((k, i) => (results[i].status === 'fulfilled' ? (data[k] = results[i].value) : failed.push(k)))
  if (failed.length) data.unavailable_sections = failed

  let places = data.places || []
  if (places.length) {
    const cats = intents.food && !intents.tourism ? FOOD_CATS : intents.tourism && !intents.food ? SIGHT_CATS : null
    if (cats) places = places.filter((p) => cats.includes(p.category))
    // Không gửi ảnh cho Gemini; chỉ giữ để server tự dựng thẻ
    data.places = places.map(({ images, ...p }) => p)
  }
  if (data.places?.length === 0 && (intents.food || intents.tourism)) data.places_note = 'No matching places in database.'
  const roomTypes = data.room_types || []
  return { data, places, roomTypes }
}

export { loaders }
