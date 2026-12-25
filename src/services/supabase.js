import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && key)

// Khi chưa cấu hình .env, app chạy ở chế độ DEMO (dữ liệu mẫu, không ghi vào database).
// PKCE: mã đổi phiên không lộ trong URL (an toàn hơn luồng implicit khi dùng link xác nhận/đặt lại mật khẩu)
export const supabase = isSupabaseConfigured
  ? createClient(url, key, { auth: { flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } })
  : null
