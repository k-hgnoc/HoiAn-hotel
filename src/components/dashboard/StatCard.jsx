export default function StatCard({ icon: Icon, label, value, hint, tone = 'forest' }) {
  const tones = { forest: 'bg-forest/10 text-forest', gold: 'bg-gold-soft text-wood', wood: 'bg-wood-soft text-wood' }
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></div>
      <div className="min-w-0">
        <p className="truncate text-xs text-wood">{label}</p>
        <p className="font-display text-2xl font-semibold leading-tight text-forest-900">{value}</p>
        {hint && <p className="truncate text-xs text-wood/70">{hint}</p>}
      </div>
    </div>
  )
}
