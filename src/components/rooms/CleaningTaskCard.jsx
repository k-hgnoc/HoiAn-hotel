import { useState } from 'react'
import { CheckCheck, ClipboardCheck, Hourglass, Loader2, Play, Save, Wrench } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'
import { timeAgo } from '../../utils/dates'

// Thẻ một phòng được giao dọn: nút thao tác thay đổi theo trạng thái hiện tại
export default function CleaningTaskCard({ task, busy, onStatus, onSaveNotes, onReport }) {
  const [notes, setNotes] = useState(task.notes || '')
  const dirty = notes.trim() !== (task.notes || '').trim()
  const locked = task.status === 'awaiting_inspection'

  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-12 min-w-[3.5rem] items-center justify-center rounded-xl bg-forest/10 px-2 font-display text-xl font-semibold text-forest">
          {task.rooms?.code}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-forest-900">{task.rooms?.name}</p>
          <p className="text-xs text-wood">Được giao {timeAgo(task.assigned_at)}</p>
        </div>
        <StatusBadge kind="cleaning" value={task.status} />
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-wood">Ghi chú</span>
        <textarea className="input min-h-[64px]" value={notes} disabled={locked || busy} maxLength={300}
          placeholder="Ví dụ: Thiếu 2 khăn tắm, đã bổ sung nước suối"
          onChange={(e) => setNotes(e.target.value)} />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        {task.status === 'pending' && (
          <button className="btn-primary" disabled={busy} onClick={() => onStatus(task, 'in_progress', notes)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Bắt đầu dọn
          </button>
        )}
        {task.status === 'in_progress' && (
          <>
            <button className="btn-primary" disabled={busy} onClick={() => onStatus(task, 'cleaned', notes)}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />} Đã dọn xong
            </button>
            <button className="btn-gold" disabled={busy} onClick={() => onStatus(task, 'awaiting_inspection', notes)}>
              <ClipboardCheck className="h-4 w-4" /> Chờ kiểm tra
            </button>
          </>
        )}
        {locked && (
          <p className="inline-flex items-center gap-1.5 text-sm text-wood"><Hourglass className="h-4 w-4" /> Đang chờ lễ tân kiểm tra</p>
        )}
        {!locked && dirty && task.status !== 'pending' && (
          <button className="btn-ghost" disabled={busy} onClick={() => onSaveNotes(task, notes)}>
            <Save className="h-4 w-4" /> Lưu ghi chú
          </button>
        )}
        <button className="btn-ghost ml-auto" onClick={() => onReport(task)}>
          <Wrench className="h-4 w-4" /> Báo thiết bị hỏng
        </button>
      </div>
    </article>
  )
}
