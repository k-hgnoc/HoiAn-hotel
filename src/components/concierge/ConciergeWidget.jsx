import { useCallback, useEffect, useRef, useState } from 'react'
import { BellRing, MessageCircle, RotateCcw, Send, Trash2, X } from 'lucide-react'
import { sendConciergeMessage } from '../../services/conciergeService'
import Cards from './ConciergeCards'

const WELCOME = 'Xin chào! Chào mừng bạn đến với khách sạn của chúng tôi tại Hội An. Mình có thể hỗ trợ bạn tìm hiểu dịch vụ khách sạn, khám phá ẩm thực và lên lịch trình du lịch. Bạn cần mình giúp gì hôm nay?'
const QUICK = [
  ['Dịch vụ khách sạn', 'Khách sạn có những dịch vụ gì?'],
  ['Quán ăn gần đây', 'Gợi ý cho mình một số quán ăn ở Hội An.'],
  ['Điểm tham quan', 'Hội An có những điểm tham quan nào nên đi?'],
  ['Lịch trình du lịch', 'Lên giúp mình lịch trình du lịch Hội An 1 ngày.'],
  ['Thông tin phòng', 'Cho mình xem các loại phòng và giá phòng.'],
]
const STORE = 'concierge:v1'
const MAX_LEN = 500
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)
const hhmm = (t) => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
const welcome = () => ({ id: 'welcome', role: 'ai', text: WELCOME, time: Date.now() })

function load() {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORE))
    if (s?.messages?.length && s.conversationId) return s
  } catch { /* bỏ qua */ }
  return { messages: [welcome()], conversationId: uid() }
}

// Hiển thị **đậm** đơn giản, không dùng dangerouslySetInnerHTML
function Text({ text }) {
  return text.split('\n').map((line, i) => (
    <span key={i} className="block min-h-[1em]">
      {line.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith('**') && p.endsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : p))}
    </span>
  ))
}

export default function ConciergeWidget({ raised = false }) {
  const [state, setState] = useState(load)
  const { messages, conversationId } = state
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(state)) } catch { /* bỏ qua */ } }, [state])
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, loading, open])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const push = useCallback((m) => setState((s) => ({ ...s, messages: [...s.messages, m] })), [])

  const send = useCallback(async (raw, { retry = false } = {}) => {
    const text = raw.trim()
    if (!text || loading) return
    setInput('')
    setState((s) => ({
      ...s,
      // bỏ thông báo lỗi cũ & gợi ý cũ khi thử lại / gửi mới
      messages: [...s.messages.filter((m) => !m.error).map((m) => ({ ...m, suggestions: undefined })), ...(retry ? [] : [{ id: uid(), role: 'user', text, time: Date.now() }])],
    }))
    setLoading(true)
    const r = await sendConciergeMessage({ message: text, conversationId })
    setLoading(false)
    push({ id: uid(), role: 'ai', text: r.reply, time: Date.now(), cards: r.cards, suggestions: r.suggestions, error: !r.success, retryText: !r.success && r.code !== 'empty_message' && r.code !== 'too_long' ? text : undefined })
  }, [loading, conversationId, push])

  const clear = () => { if (!loading) setState({ messages: [welcome()], conversationId: uid() }) }
  const showQuick = messages.length <= 1 && !loading

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Mở trợ lý Concierge"
          className={`fixed right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-cc-navy text-white shadow-lg transition hover:bg-cc-navy2 focus-visible:outline-cc-teal ${raised ? 'bottom-24 md:bottom-4' : 'bottom-4'}`}>
          <MessageCircle className="h-6 w-6" />
          <span className="absolute right-1 top-1 h-3 w-3 rounded-full border-2 border-cc-navy bg-cc-teal" />
        </button>
      )}

      {open && (
        <section role="dialog" aria-label="Hoi An Hotel Concierge"
          className="fixed z-50 flex flex-col overflow-hidden bg-cc-bg shadow-2xl max-sm:inset-0 sm:bottom-4 sm:right-4 sm:h-[600px] sm:max-h-[calc(100vh-2rem)] sm:w-[380px] sm:rounded-2xl sm:border sm:border-cc-navy/10">
          <header className="flex items-center gap-3 bg-cc-navy px-4 py-3 text-white">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cc-teal/20 text-cc-teal"><BellRing className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-sans text-[15px] font-semibold leading-tight">Hoi An Hotel Concierge</h2>
              <p className="flex items-center gap-1.5 text-xs text-white/70"><span className="h-2 w-2 rounded-full bg-cc-teal" />Your personal travel assistant</p>
            </div>
            <button onClick={clear} disabled={loading} aria-label="Xóa cuộc trò chuyện" title="Xóa cuộc trò chuyện" className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
            <button onClick={() => setOpen(false)} aria-label="Đóng" className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-live="polite">
            {messages.map((m, i) => {
              const mine = m.role === 'user'
              const last = i === messages.length - 1
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${mine ? 'rounded-br-md bg-cc-navy text-white' : m.error ? 'rounded-bl-md border border-amber-300 bg-amber-50 text-cc-ink' : 'rounded-bl-md border border-cc-navy/10 bg-white text-cc-ink'}`}>
                    <Text text={m.text} />
                  </div>
                  {!mine && <div className="w-[88%]"><Cards cards={m.cards} /></div>}
                  <span className="mt-1 px-1 text-[11px] text-cc-muted">{hhmm(m.time)}</span>
                  {m.error && m.retryText && last && !loading && (
                    <button onClick={() => send(m.retryText, { retry: true })} className="mt-1 inline-flex items-center gap-1 rounded-full border border-cc-teal px-3 py-1 text-xs font-medium text-cc-navy2 hover:bg-cc-teal/10"><RotateCcw className="h-3 w-3" />Thử lại</button>
                  )}
                  {!mine && m.suggestions?.length > 0 && last && !loading && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.suggestions.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-cc-teal/50 bg-white px-3 py-1 text-xs text-cc-navy2 transition hover:bg-cc-teal hover:text-white">{s}</button>)}
                    </div>
                  )}
                </div>
              )
            })}
            {loading && (
              <div className="flex items-start" role="status" aria-label="Đang soạn câu trả lời">
                <div className="flex gap-1 rounded-2xl rounded-bl-md border border-cc-navy/10 bg-white px-4 py-3">
                  {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-cc-teal" style={{ animationDelay: `${d}ms` }} />)}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-cc-navy/10 bg-white">
            <div className={`flex gap-1.5 overflow-x-auto px-3 pt-2.5 ${showQuick ? 'flex-wrap' : ''}`}>
              {QUICK.map(([label, q]) => (
                <button key={label} onClick={() => send(q)} disabled={loading} className="shrink-0 rounded-full border border-cc-navy/15 bg-cc-bg px-3 py-1 text-xs text-cc-ink transition hover:border-cc-teal hover:text-cc-navy2 disabled:opacity-50">{label}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex items-center gap-2 p-3">
              <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={MAX_LEN} placeholder="Nhập câu hỏi của bạn…" aria-label="Tin nhắn"
                className="min-w-0 flex-1 rounded-full border border-cc-navy/15 bg-cc-bg px-4 py-2.5 text-sm text-cc-ink placeholder:text-cc-muted focus:border-cc-teal focus:outline-none" />
              <button type="submit" disabled={!input.trim() || loading} aria-label="Gửi" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cc-navy text-white transition hover:bg-cc-navy2 disabled:opacity-40"><Send className="h-4 w-4" /></button>
            </form>
          </div>
        </section>
      )}
    </>
  )
}
