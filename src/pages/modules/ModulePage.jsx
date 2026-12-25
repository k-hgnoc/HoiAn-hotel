import { useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import CrudPage from './CrudPage'
import { MODULES } from './config'

export default function ModulePage({ name }) {
  const { role } = useAuth()
  const [tab, setTab] = useState(0)
  const list = useMemo(() => [MODULES[name](role)].flat(), [name, role])
  return (
    <div className="space-y-3">
      {list.length > 1 && <div className="flex gap-2">{list.map((c, i) => (
        <button key={c.table} className={i === tab ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab(i)}>{c.title}</button>
      ))}</div>}
      <CrudPage key={name + tab} cfg={list[tab] || list[0]} />
    </div>
  )
}
