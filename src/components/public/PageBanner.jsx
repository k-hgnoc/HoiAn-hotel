import Lantern from '../common/Lantern'

// Dải tiêu đề đầu trang cho các trang con (Phòng, Dịch vụ)
export default function PageBanner({ eyebrow, title, children }) {
  return (
    <section className="relative overflow-hidden bg-forest-900 text-ivory">
      <div className="pointer-events-none absolute -right-6 top-0 flex gap-6 opacity-30" aria-hidden="true">
        <Lantern size={34} className="-translate-y-4" /><Lantern size={46} color="#C9573C" /><Lantern size={30} className="-translate-y-8" />
      </div>
      <div className="relative mx-auto max-w-6xl space-y-3 px-4 py-14 sm:py-16">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">{eyebrow}</p>}
        <h1 className="max-w-2xl text-4xl font-semibold text-warm">{title}</h1>
        {children && <p className="max-w-2xl text-ivory/75">{children}</p>}
      </div>
    </section>
  )
}
