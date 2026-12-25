import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase'
import { HOTEL } from '../utils/hotelInfo'

// Nội dung trang chung do chủ khách sạn chỉnh trong /admin/site. Chưa chỉnh thì dùng giá trị mặc định.
export const SITE_DEFAULTS = {
  hero_title: HOTEL.tagline,
  hero_subtitle: 'Nghỉ ngơi trong căn phòng ấm cúng, thưởng thức món ngon địa phương và được chăm sóc như người nhà.',
  hero_images: [],
  about_title: 'Một gia đình nhỏ, một mái nhà ấm giữa phố cổ',
  about_text: `${HOTEL.name} được xây dựng với mong muốn mang đến cho du khách cảm giác như về nhà: yên tĩnh, gần gũi và đậm bản sắc Hội An. Mỗi căn phòng, mỗi món ăn và mỗi lời chào đều được chăm chút để kỳ nghỉ của bạn trọn vẹn.`,
  about_images: [],
  address: HOTEL.address,
  phone: HOTEL.phone,
  email: HOTEL.email,
  check_in_time: HOTEL.checkInTime,
  check_out_time: HOTEL.checkOutTime,
  // Thông tin cho trợ lý AI (mặc định rỗng = chưa có thông tin)
  ai_breakfast: '', ai_laundry: '', ai_transport: '', ai_facilities: '', ai_booking_policy: '', ai_cancellation_policy: '', ai_other: '',
}

const empty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length)
const merge = (v = {}) => Object.fromEntries(Object.entries(SITE_DEFAULTS).map(([k, d]) => [k, empty(v[k]) ? d : v[k]]))

let cache = null
let inflight = null
const listeners = new Set()

function fetchSite() {
  if (!supabase) return Promise.resolve(SITE_DEFAULTS)
  inflight ||= supabase.from('site_content').select('value').eq('key', 'general').maybeSingle()
    .then(({ data }) => (cache = merge(data?.value)), () => SITE_DEFAULTS)
    .finally(() => { inflight = null })
  return inflight
}

// Gọi sau khi chủ lưu nội dung để các trang đang mở cập nhật ngay
export function refreshSite() {
  cache = null
  return fetchSite().then((v) => { listeners.forEach((l) => l(v)); return v })
}

export function useSite() {
  const [site, setSite] = useState(cache || SITE_DEFAULTS)
  useEffect(() => {
    listeners.add(setSite)
    if (!cache) fetchSite().then(setSite)
    return () => listeners.delete(setSite)
  }, [])
  return site
}
