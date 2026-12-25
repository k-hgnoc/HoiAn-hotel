// Gọi backend chatbot. API key Gemini nằm ở server, không bao giờ ở đây.
const BASE = (import.meta.env.VITE_CONCIERGE_API_URL || '').replace(/\/$/, '')

export async function sendConciergeMessage({ message, conversationId }) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 35_000)
  try {
    const res = await fetch(`${BASE}/api/chatbot/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, conversationId }),
      signal: ctrl.signal,
    })
    const data = await res.json().catch(() => null)
    if (data && typeof data.reply === 'string') return data // thành công hoặc lỗi có lời nhắn thân thiện từ server
    return { success: false, code: 'bad_response', reply: 'Có lỗi xảy ra, vui lòng thử lại.', suggestions: [] }
  } catch (e) {
    const offline = e?.name !== 'AbortError'
    return {
      success: false, code: offline ? 'network' : 'timeout', suggestions: [],
      reply: offline ? 'Không kết nối được tới trợ lý. Vui lòng kiểm tra mạng rồi thử lại.' : 'Trợ lý phản hồi quá lâu. Vui lòng thử lại.',
    }
  } finally {
    clearTimeout(timer)
  }
}
