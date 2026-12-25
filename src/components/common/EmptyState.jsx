export default function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
      {Icon && <Icon className="mb-1 h-6 w-6 text-gold" />}
      <p className="text-sm font-medium text-forest-900">{title}</p>
      {hint && <p className="max-w-sm text-xs text-wood">{hint}</p>}
    </div>
  )
}
