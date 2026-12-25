// Nhãn + ô nhập + thông báo lỗi. <label> bao quanh nên tự gắn với ô nhập bên trong.
export default function FormField({ label, error, hint, required = false, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-forest-900">
        {label}{required && <span className="text-red-700"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-wood/80">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  )
}
