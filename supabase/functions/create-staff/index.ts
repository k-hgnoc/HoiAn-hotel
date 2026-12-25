// Edge Function: Chủ khách sạn tạo tài khoản nhân viên.
// Dùng service_role nên PHẢI tự kiểm tra quyền; không bao giờ đưa khóa này xuống trình duyệt.
//
// Biến môi trường (Supabase Dashboard > Edge Functions > Secrets):
//   ALLOWED_ORIGINS = https://khachsan.example,https://www.khachsan.example   (bắt buộc khi chạy thật)
//   (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY do Supabase tự cấp)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

const ROLES = ['owner', 'receptionist', 'housekeeping', 'service', 'kitchen']
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/
const PHONE_RE = /^[0-9+ ().-]{8,20}$/

const allowed = (Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean)

function corsFor(req: Request) {
  const origin = (req.headers.get('Origin') || '').replace(/\/$/, '')
  // Không khai báo ALLOWED_ORIGINS = chỉ cho localhost (dev). Không bao giờ dùng '*'.
  const ok = allowed.length ? allowed.includes(origin) : /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
  return {
    ...(ok ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
}

// Mật khẩu nhân viên: >= 10 ký tự, có chữ hoa, chữ thường và số
function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== 'string' || pw.length < 10 || pw.length > 72) return 'Mật khẩu phải từ 10 đến 72 ký tự.'
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu cần có chữ hoa, chữ thường và số.'
  if (/^Hoian@123$/i.test(pw)) return 'Không dùng mật khẩu mẫu trong tài liệu.'
  return null
}

Deno.serve(async (req) => {
  const cors = corsFor(req)
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405)

  // Từ chối trình duyệt từ domain lạ (CORS chỉ ngăn đọc kết quả, không ngăn gửi; nên chặn hẳn ở đây)
  const origin = req.headers.get('Origin')
  if (origin && !('Access-Control-Allow-Origin' in cors)) return reply({ error: 'Origin không được phép.' }, 403)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 1) Xác thực: JWT phải hợp lệ
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return reply({ error: 'Chưa đăng nhập.' }, 401)
  const { data: { user }, error: authErr } = await db.auth.getUser(token)
  if (authErr || !user) return reply({ error: 'Phiên đăng nhập không hợp lệ.' }, 401)

  // 2) Phân quyền: chỉ Owner đang hoạt động
  const { data: me } = await db.from('profiles').select('role, is_active').eq('id', user.id).maybeSingle()
  if (me?.role !== 'owner' || !me.is_active) return reply({ error: 'Chỉ chủ khách sạn được tạo tài khoản.' }, 403)

  // 3) Kiểm tra đầu vào
  let input: Record<string, unknown>
  try { input = await req.json() } catch { return reply({ error: 'Dữ liệu không hợp lệ.' }, 400) }
  const email = String(input.email ?? '').trim().toLowerCase()
  const full_name = String(input.full_name ?? '').trim()
  const phone = String(input.phone ?? '').trim()
  const role = String(input.role ?? '')
  const password = input.password
  if (!EMAIL_RE.test(email)) return reply({ error: 'Email không hợp lệ.' }, 400)
  if (full_name.length < 2 || full_name.length > 100) return reply({ error: 'Họ tên phải từ 2 đến 100 ký tự.' }, 400)
  if (phone && !PHONE_RE.test(phone)) return reply({ error: 'Số điện thoại không hợp lệ.' }, 400)
  if (!ROLES.includes(role)) return reply({ error: 'Vai trò không hợp lệ.' }, 400)
  const weak = passwordProblem(password)
  if (weak) return reply({ error: weak }, 400)

  // 4) Tạo tài khoản
  const { data, error } = await db.auth.admin.createUser({
    email, password: password as string, email_confirm: true, user_metadata: { full_name, phone },
  })
  if (error || !data?.user) {
    console.error('[create-staff] createUser', error?.message)
    return reply({ error: /already|registered|exists/i.test(error?.message || '') ? 'Email này đã có tài khoản.' : 'Không tạo được tài khoản.' }, 400)
  }

  const a = await db.from('profiles').update({ role, is_active: true, phone: phone || null }).eq('id', data.user.id)
  const b = await db.from('employees').insert({ profile_id: data.user.id, full_name, email, phone: phone || null, position: role })
  const failed = a.error || b.error
  if (failed) {
    console.error('[create-staff] gán vai trò', failed.message)
    await db.auth.admin.deleteUser(data.user.id) // hoàn tác để không để lại tài khoản dở dang
    return reply({ error: 'Không lưu được hồ sơ nhân viên.' }, 500)
  }
  console.log(`[create-staff] owner=${user.id} created=${data.user.id} role=${role}`)
  return reply({ ok: true })
})
