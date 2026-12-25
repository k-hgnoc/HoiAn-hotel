import { useEffect, useState } from 'react'
import { Loader2, Send } from 'lucide-react'
import Modal from './Modal'
import FormField from './FormField'
import { useToast } from './Toast'
import { createIncident } from '../../services/incidentService'
import { friendlyError } from '../../utils/errors'

// Form báo cáo dùng chung cho mọi vai trò (vệ sinh, phục vụ, bếp):
//   type = equipment | supply | incident | ingredient | support
export default function ReportIssueModal({
  open, onClose, type, heading, rooms = [], defaultRoomId = '', showRoom = true,
  titleLabel = 'Tiêu đề', titlePlaceholder = '', descriptionLabel = 'Mô tả chi tiết', successMessage = 'Đã gửi báo cáo.',
  onSubmitted,
}) {
  const toast = useToast()
  const [roomId, setRoomId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) { setRoomId(defaultRoomId || ''); setTitle(''); setDescription(''); setError(''); setBusy(false) }
  }, [open, defaultRoomId])

  async function submit(e) {
    e?.preventDefault()
    if (title.trim().length < 2) { setError('Vui lòng nhập tiêu đề (ít nhất 2 ký tự).'); return }
    setBusy(true)
    try {
      await createIncident({ type, roomId, title, description })
      toast.success(successMessage)
      onSubmitted?.()
      onClose()
    } catch (err) {
      console.error('Lỗi gửi báo cáo:', err)
      toast.error(friendlyError(err, 'Không gửi được báo cáo. Vui lòng thử lại.'))
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title={heading} busy={busy}
      footer={(
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Hủy bỏ</button>
          <button type="submit" form="report-issue-form" className="btn-primary" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Gửi báo cáo
          </button>
        </>
      )}>
      <form id="report-issue-form" onSubmit={submit} className="space-y-4" noValidate>
        {showRoom && (
          <FormField label="Phòng liên quan">
            <select className="input" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              <option value="">Không gắn với phòng nào</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} – {r.name}</option>)}
            </select>
          </FormField>
        )}
        <FormField label={titleLabel} required error={error}>
          <input className="input" value={title} maxLength={120} placeholder={titlePlaceholder}
            onChange={(e) => { setTitle(e.target.value); setError('') }} />
        </FormField>
        <FormField label={descriptionLabel}>
          <textarea className="input min-h-[96px]" value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
      </form>
    </Modal>
  )
}
