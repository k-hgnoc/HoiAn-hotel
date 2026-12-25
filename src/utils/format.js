export const formatVND = (n) =>
  new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0)) + ' ₫'

export const formatShortVND = (n) => {
  const v = Number(n) || 0
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace('.0', '') + ' tr'
  if (v >= 1e3) return Math.round(v / 1e3) + 'k'
  return String(v)
}

export const formatDate = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '—')
