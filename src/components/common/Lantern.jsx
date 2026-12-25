// Đèn lồng Hội An vẽ bằng SVG (thay bằng ảnh thật trong src/assets khi có)
export default function Lantern({ className = '', color = '#D5AC55', size = 64 }) {
  return (
    <svg className={className} width={size} height={size * 1.6} viewBox="0 0 60 96" fill="none" aria-hidden="true">
      <line x1="30" y1="0" x2="30" y2="12" stroke="#795640" strokeWidth="2" />
      <rect x="20" y="10" width="20" height="6" rx="2" fill="#795640" />
      <ellipse cx="30" cy="46" rx="25" ry="30" fill={color} />
      <path d="M30 16 C14 30 14 62 30 76 M30 16 C46 30 46 62 30 76 M30 16 V76" stroke="#795640" strokeOpacity=".35" strokeWidth="1.5" />
      <rect x="20" y="74" width="20" height="6" rx="2" fill="#795640" />
      <path d="M24 80 V94 M30 80 V96 M36 80 V94" stroke="#795640" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
