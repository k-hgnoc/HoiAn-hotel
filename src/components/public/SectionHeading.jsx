export default function SectionHeading({ eyebrow, title, children, center = false }) {
  return (
    <div className={`space-y-2 ${center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}`}>
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[.2em] text-gold">{eyebrow}</p>}
      <h2 className="text-3xl font-semibold text-forest">{title}</h2>
      {children && <p className="text-wood">{children}</p>}
    </div>
  )
}
