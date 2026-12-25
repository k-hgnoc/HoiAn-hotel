import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../services/supabase'
import { ROLE_LABELS } from '../utils/roles'
import { loginGuard } from '../utils/security'

const AuthContext = createContext(null)
const DEMO_KEY = 'hoian_demo_role'
// Chế độ demo (chọn vai trò không cần mật khẩu) CHỈ tồn tại khi chạy `npm run dev`. Bản build production không bao giờ có.
const DEMO_ALLOWED = import.meta.env.DEV

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  // Chế độ demo: chọn vai trò để xem giao diện, không có dữ liệu thật
  useEffect(() => {
    if (isSupabaseConfigured) return
    if (!DEMO_ALLOWED) { localStorage.removeItem(DEMO_KEY); setLoading(false); return }
    const role = localStorage.getItem(DEMO_KEY)
    if (role) setProfile({ id: 'demo', full_name: `Demo – ${ROLE_LABELS[role]}`, role, is_active: true })
    setLoading(false)
  }, [])

  // Supabase thật: lắng nghe phiên đăng nhập
  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      if (!s) { setProfile(null); setLoading(false) }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Tải profile (role lưu trong database) sau khi có phiên
  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user) return
    let cancelled = false
    setLoading(true)
    supabase.from('profiles').select('id, full_name, role, is_active, avatar').eq('id', session.user.id).single()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data || !data.is_active) {
          supabase.auth.signOut()
          setProfile(null)
        } else setProfile(data)
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [session])

    const signIn = useCallback(async (email, password) => {
    if (!isSupabaseConfigured) throw new Error('Chưa cấu hình Supabase.')
    const wait = loginGuard.waitSeconds()
    if (wait > 0) throw new Error(`Bạn đã thử sai nhiều lần. Vui lòng đợi ${wait} giây rồi thử lại.`)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (!error) loginGuard.reset()
    if (error) {
      loginGuard.fail()
      if (error.status === 429 || /rate limit|too many/i.test(error.message)) throw new Error('Quá nhiều yêu cầu đăng nhập. Vui lòng đợi vài phút rồi thử lại.')
      if (/not confirmed/i.test(error.message)) throw new Error('Tài khoản chưa xác nhận email.')
      if (/invalid login/i.test(error.message)) throw new Error('Email hoặc mật khẩu không đúng.')
      throw new Error('Không đăng nhập được: ' + error.message)
    }
  }, [])

  // Tải lại hồ sơ sau khi khách sửa thông tin/ảnh đại diện
  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !session?.user) return
    const { data } = await supabase.from('profiles').select('id, full_name, role, is_active, avatar').eq('id', session.user.id).single()
    if (data) setProfile(data)
  }, [session])

  const signInDemo = useCallback((role) => {
    if (!DEMO_ALLOWED) return
    localStorage.setItem(DEMO_KEY, role)
    setProfile({ id: 'demo', full_name: `Demo – ${ROLE_LABELS[role]}`, role, is_active: true })
  }, [])

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut()
    else localStorage.removeItem(DEMO_KEY)
    window.location.assign('/') // về trang chung sau khi đăng xuất
  }, [])

  return (
    <AuthContext.Provider value={{ profile, role: profile?.role, email: session?.user?.email, loading, signIn, signInDemo, signOut, refreshProfile, isDemo: !isSupabaseConfigured && DEMO_ALLOWED }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
