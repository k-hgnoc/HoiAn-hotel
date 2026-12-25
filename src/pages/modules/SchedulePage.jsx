import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import { useToast } from '../../components/common/Toast'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { ROLE_LABELS } from '../../utils/roles'

const SHIFTS = { morning: 'Sáng 6–14h', afternoon: 'Chiều 14–22h', night: 'Đêm 22–6h', off: 'Nghỉ' }
const day = (offset, i) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7 + i); return d }
const key = (d) => d.toLocaleDateString('sv-SE')

export default function SchedulePage() {
  const { role } = useAuth()
  const toast = useToast()
  const canEdit = role === 'owner'
  const [week, setWeek] = useState(0)
  const [dept, setDept] = useState('')
  const [staff, setStaff] = useState([])
  const [cells, setCells] = useState({})
  const days = Array.from({ length: 7 }, (_, i) => day(week, i))

  const load = useCallback(async () => {
    if (!supabase) return
    // RLS: Chủ thấy tất cả, nhân viên chỉ thấy lịch của mình
    const [e, s] = await Promise.all([
      supabase.from('employees').select('id, full_name, position').eq('status', 'active').order('position').order('code'),
      supabase.from('work_schedules').select('*').gte('work_date', key(day(week, 0))).lte('work_date', key(day(week, 6))),
    ])
    if (e.error || s.error) return toast.error(friendlyError(e.error || s.error))
    setStaff(e.data)
    setCells(Object.fromEntries(s.data.map((x) => [x.employee_id + x.work_date, x.shift])))
  }, [week])
  useEffect(() => { load() }, [load])

  const set = async (employee_id, work_date, shift) => {
    const q = shift
      ? supabase.from('work_schedules').upsert({ employee_id, work_date, shift }, { onConflict: 'employee_id,work_date' })
      : supabase.from('work_schedules').delete().match({ employee_id, work_date })
    const { error } = await q
    error ? toast.error(friendlyError(error)) : toast.success('Đã cập nhật lịch.')
    load()
  }

  return (
    <div className="space-y-4">
      <PageHeader title={canEdit ? 'Lịch làm việc nhân viên' : 'Lịch làm việc của tôi'} actions={<>
        {canEdit && <select className="input w-44" value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">Tất cả bộ phận</option>
          {Object.entries(ROLE_LABELS).filter(([k]) => k !== 'customer').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>}
        <button className="btn-ghost" onClick={() => setWeek(week - 1)}>← Tuần trước</button>
        <button className="btn-ghost" onClick={() => setWeek(0)}>Tuần này</button>
        <button className="btn-ghost" onClick={() => setWeek(week + 1)}>Tuần sau →</button>
      </>} />
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr><th className="px-3 py-3">Nhân viên</th>{days.map((d) => <th key={key(d)} className="px-2 py-3">{d.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })}</th>)}</tr></thead>
          <tbody>{staff.filter((e) => !dept || e.position === dept).map((e) => (
            <tr key={e.id} className="border-t border-wood/10">
              <td className="whitespace-nowrap px-3 py-2"><b>{e.full_name}</b><div className="text-xs text-wood">{ROLE_LABELS[e.position]}</div></td>
              {days.map((d) => { const v = cells[e.id + key(d)] || ''; return (
                <td key={key(d)} className="px-2 py-2">
                  {canEdit ? <select className="input min-w-[8rem] text-xs" value={v} onChange={(x) => set(e.id, key(d), x.target.value)}>
                    <option value="">—</option>{Object.entries(SHIFTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select> : <span className="whitespace-nowrap">{SHIFTS[v] || '—'}</span>}
                </td>) })}
            </tr>
          ))}</tbody>
        </table>
        {!staff.length && <p className="p-6 text-center text-wood">Chưa có dữ liệu.</p>}
      </div>
    </div>
  )
}
