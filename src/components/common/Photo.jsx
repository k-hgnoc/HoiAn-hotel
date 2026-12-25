import Lantern from './Lantern'

// Ảnh có sẵn khung dự phòng (đèn lồng) khi chưa có ảnh trong database
export default function Photo({ src, alt = '', className = '' }) {
  if (src) return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br from-gold-soft via-ivory to-wood-soft ${className}`} role="img" aria-label={alt || 'Chưa có ảnh'}>
      <Lantern size={36} color="#D5AC55" className="opacity-70" />
    </div>
  )
}
