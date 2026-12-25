import { useState } from 'react'
import { CheckCheck, ClipboardCheck, History, Hourglass, RefreshCw, SprayCan, Sparkles, Wrench } from 'lucide-react'
import { useMyCleaning } from '../../hooks/useMyCleaning'
import { setCleaningStatus } from '../../services/cleaningService'
import { friendlyError } from '../../utils/errors'
import { formatDateTime } from '../../utils/dates'
import PageHeader from '../../components/common/PageHeader'
import Spinner from '../../components/common/Spinner'
import ErrorState from '../../components/common/ErrorState'
import EmptyState from '../../components/common/EmptyState'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import ReportIssueModal from '../../components/common/ReportIssueModal'
import { useToast } from '../../components/common/Toast'
import StatCard from '../../components/dashboard/StatCard'
import Panel from '../../components/dashboard/Panel'
import CleaningTaskCard from '../../components/rooms/CleaningTaskCard'

const SUCCESS = {
  in_progress: (c) => `Bắt đầu dọn phòng ${c}`,
  awaiting_inspection: (c) => `Đã báo phòng ${c} chờ kiểm tra`,
  cleaned: (c) => `Phòng ${c} đã dọn xong và sẵn sàng đón khách`,
}

export default function MyCleaningPage() {
  const { data, loading, refreshing, error, reload } = useMyCleaning()
  const toast = useToast()
  const [busyId, setBusyId] = useState(null)
  const [finishing, setFinishing] = useState(null) // { task, notes } chờ xác nhận "Đã dọn xong"
  const [report, setReport] = useState({ open: false, roomId: '' })

  if (loading) return <Spinner />
  if (error && !data) return <ErrorState message={error} onRetry={() => reload()} />

  async function run(task, action, message) {
    setBusyId(task.id)
    try {
      await action()
      toast.success(message)
      return true
    } catch (e) {
      console.error(e)
      toast.error(friendlyError(e))
      return false
    } finally {
      setBusyId(null)
      reload({ silent: true })
    }
  }

  function handleStatus(task, status, notes) {
    // "Đã dọn xong" đưa phòng về Trống nên hỏi lại cho chắc
    if (status === 'cleaned') { setFinishing({ task, notes }); return }
    return run(task, () => setCleaningStatus(task.id, status, notes), SUCCESS[status](task.rooms?.code))
  }

  const handleSaveNotes = (task, notes) =>
    run(task, () => setCleaningStatus(task.id, undefined, notes), 'Đã lưu ghi chú')

  async function confirmFinish() {
    const { task, notes } = finishing
    const ok = await run(task, () => setCleaningStatus(task.id, 'cleaned', notes), SUCCESS.cleaned(task.rooms?.code))
    if (ok) setFinishing(null)
  }

  const { stats, active, history, rooms } = data

  return (
    <div className="space-y-6">
      <PageHeader title="Công việc vệ sinh"
        subtitle="Các phòng được giao cho bạn dọn"
        actions={(
          <>
            <button className="btn-ghost" onClick={() => reload({ silent: true })} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Làm mới
            </button>
            <button className="btn-gold" onClick={() => setReport({ open: true, roomId: '' })}>
              <Wrench className="h-4 w-4" /> Báo thiết bị hỏng
            </button>
          </>
        )} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={SprayCan} label="Chờ vệ sinh" value={stats.pending} tone="gold" />
        <StatCard icon={Sparkles} label="Đang vệ sinh" value={stats.inProgress} />
        <StatCard icon={Hourglass} label="Chờ kiểm tra" value={stats.awaiting} tone="wood" />
        <StatCard icon={CheckCheck} label="Đã dọn hôm nay" value={stats.doneToday} />
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-forest">Phòng được giao ({active.length})</h2>
        {active.length === 0
          ? <div className="card"><EmptyState icon={ClipboardCheck} title="Hiện chưa có phòng nào được giao cho bạn"
              hint="Khi khách trả phòng và lễ tân giao việc, phòng sẽ hiện ở đây." /></div>
          : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {active.map((t) => (
                <CleaningTaskCard key={t.id} task={t} busy={busyId === t.id}
                  onStatus={handleStatus} onSaveNotes={handleSaveNotes}
                  onReport={(task) => setReport({ open: true, roomId: task.room_id })} />
              ))}
            </div>
          )}
      </section>

      <Panel title="Lịch sử công việc đã làm" count={history.length}>
        {history.length === 0
          ? <EmptyState icon={History} title="Chưa có phòng nào được dọn xong" />
          : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory text-xs text-wood">
                  <tr>
                    <th className="px-4 py-2 font-medium">Phòng</th>
                    <th className="px-4 py-2 font-medium">Hoàn thành lúc</th>
                    <th className="px-4 py-2 font-medium">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-wood/10">
                  {history.map((t) => (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-forest-900">{t.rooms?.code} – {t.rooms?.name}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{formatDateTime(t.completed_at)}</td>
                      <td className="px-4 py-2.5 text-wood">{t.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Panel>

      <ConfirmDialog open={Boolean(finishing)} busy={busyId === finishing?.task.id}
        title={`Phòng ${finishing?.task.rooms?.code ?? ''} đã dọn xong?`}
        message="Phòng sẽ chuyển sang trạng thái Trống và sẵn sàng đón khách mới."
        confirmLabel="Đã dọn xong"
        onConfirm={confirmFinish} onCancel={() => setFinishing(null)} />

      <ReportIssueModal open={report.open} onClose={() => setReport({ open: false, roomId: '' })}
        type="equipment" heading="Báo thiết bị hỏng" rooms={rooms} defaultRoomId={report.roomId}
        titleLabel="Thiết bị hỏng" titlePlaceholder="Ví dụ: Máy lạnh không mát"
        successMessage="Đã gửi báo cáo thiết bị hỏng cho lễ tân." />
    </div>
  )
}
