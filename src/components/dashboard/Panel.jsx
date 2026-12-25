// Khối nội dung có tiêu đề, số đếm và nút thao tác (dùng cho mọi dashboard)
export default function Panel({ title, count, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      <header className="flex items-center gap-2 border-b border-wood/10 px-4 py-3">
        <h2 className="font-display text-lg font-semibold text-forest">{title}</h2>
        {count != null && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-medium text-wood">{count}</span>}
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  )
}
