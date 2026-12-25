import { STATUS, TONES } from '../../utils/status'

// <StatusBadge kind="booking" value="pending" /> — kind: room | booking | cleaning | task | request | kitchen | priority | source | incident
export default function StatusBadge({ kind, value, className = '' }) {
  const [label, tone] = STATUS[kind]?.[value] ?? [value ?? '—', 'neutral']
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}>
      {label}
    </span>
  )
}
