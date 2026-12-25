import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import Modal from '../../components/common/Modal'
import ImageInput from '../../components/common/ImageInput'
import FormField from '../../components/common/FormField'
import { useToast } from '../../components/common/Toast'
import { supabase } from '../../services/supabase'
import { friendlyError } from '../../utils/errors'
import { safeUrl } from '../../utils/security'

// Ném lỗi Supabase; `must` báo lỗi khi RLS làm câu lệnh không tác động dòng nào
export const run = async (q) => { const { data, error } = await q; if (error) throw error; return data }
export const must = async (q) => { const d = await run(q.select()); if (!d.length) throw new Error('Không có quyền hoặc dữ liệu đã thay đổi.'); return d[0] }

const local = (v) => { const d = new Date(v); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
const toInput = (f, v) => f.t === 'images' ? (v || []) : v == null ? (f.def ?? '') : f.t === 'datetime-local' ? local(v) : f.t === 'list' ? v.join(', ') : f.t === 'json' ? JSON.stringify(v, null, 2) : v
function fromInput(f, v) {
  if (f.t === 'images') return v
  if (f.t === 'list') return String(v).split(',').map((s) => s.trim()).filter(Boolean)
  if (v === '') return null
  if (f.t === 'number') return Number(v)
  if (f.t === 'json') return JSON.parse(v)
  if (f.t === 'datetime-local') return new Date(v).toISOString()
  if (f.t === 'bool') return String(v) === 'true'
  return v
}

function FormModal({ form, onClose, onDone }) {
  const toast = useToast()
  const [values, setValues] = useState(() => Object.fromEntries(form.fields.map((f) => [f.k, toInput(f, form.row?.[f.k])])))
  const [options, setOptions] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    form.fields.filter((f) => f.from).forEach(async (f) => {
      try {
        const [table, cols, label] = f.from
        const rows = await run(supabase.from(table).select(cols))
        setOptions((o) => ({ ...o, [f.k]: rows.map((r) => [r.id, label(r)]).filter(([, l]) => l) }))
      } catch (e) { toast.error(friendlyError(e)) }
    })
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const data = Object.fromEntries(form.fields.map((f) => [f.k, fromInput(f, values[f.k])]))
      // Khi thêm mới, bỏ ô trống để database dùng giá trị mặc định
      if (!form.row) Object.keys(data).forEach((k) => data[k] === null && delete data[k])
      await form.save(data)
      toast.success('Đã lưu.')
      onDone()
    } catch (err) {
      toast.error(err instanceof SyntaxError ? 'JSON không hợp lệ.' : friendlyError(err, err.message))
    } finally { setBusy(false) }
  }

  return (
    <Modal open title={form.title} onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="space-y-3">
        {form.fields.map((f) => {
          const props = { className: 'input', required: f.req, value: values[f.k], onChange: (e) => setValues({ ...values, [f.k]: e.target.value }) }
          const opts = f.opts || options[f.k] || (f.from && []) || (f.t === 'bool' && [['true', 'Có'], ['false', 'Không']])
          if (f.t === 'images') return <div key={f.k}><p className="mb-1 text-sm font-medium">{f.l}</p><ImageInput onBusy={setBusy} value={values[f.k]} onChange={(x) => setValues((v) => ({ ...v, [f.k]: x }))} /></div>
          return (
            <FormField key={f.k} label={f.l} required={f.req}>
              {opts ? <select {...props}><option value="">— Chọn —</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                : ['area', 'json'].includes(f.t) ? <textarea rows={f.t === 'json' ? 7 : 3} {...props} />
                : <input type={f.t === 'list' ? 'text' : f.t || 'text'} min={f.t === 'number' ? 0 : undefined} {...props} />}
            </FormField>
          )
        })}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
      </form>
    </Modal>
  )
}

export default function CrudPage({ cfg }) {
  const toast = useToast()
  const [rows, setRows] = useState([])
  const [state, setState] = useState('loading')
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(null)
  const [detail, setDetail] = useState(null)
  const pk = cfg.pk || 'id'

  const load = useCallback(async () => {
    if (!supabase) return setState('Chế độ demo: hãy điền .env để dùng chức năng này.')
    const [col, asc] = cfg.order || ['created_at', false]
    try {
      setRows(await run(supabase.from(cfg.table).select(cfg.select || '*').order(col, { ascending: asc }).limit(200)))
      setState('')
    } catch (e) { setState(friendlyError(e)) }
  }, [cfg])
  useEffect(() => { load() }, [load])

  const act = async (fn) => {
    try { await fn(); toast.success('Đã cập nhật.') } catch (e) { toast.error(friendlyError(e, e.message)) }
    load()
  }
  const openForm = (title, fields, save, row) => setForm({ title, fields, save, row })
  const add = () => openForm(`Thêm ${cfg.title.toLowerCase()}`, cfg.fields, cfg.create || ((d) => must(supabase.from(cfg.table).insert(d))))
  const edit = (r) => openForm('Chỉnh sửa', cfg.editFields || cfg.fields, (d) => must(supabase.from(cfg.table).update(d).eq(pk, r[pk])), r)
  const remove = (r) => window.confirm('Xóa bản ghi này?') && act(() => must(supabase.from(cfg.table).delete().eq(pk, r[pk])))

  const shown = rows.filter(cfg.filter || Boolean).filter((r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase()))

  const buttons = (r) => <>
    {cfg.actions?.filter((a) => !a.show || a.show(r)).map((a) => (
      <button key={a.label} className="btn-ghost" onClick={() => { setDetail(null); a.fields
        ? openForm(a.label, a.fields, (d) => a.run(r, d), a.prefill ? r : undefined) : act(() => a.run(r)) }}>{a.label}</button>
    ))}
    {cfg.fields && cfg.edit !== false && <button className="btn-ghost" onClick={() => { setDetail(null); edit(r) }}>Sửa</button>}
    {cfg.del && <button className="btn-ghost" onClick={() => { setDetail(null); remove(r) }}>Xóa</button>}
  </>
  const info = (r) => <dl className="space-y-1 text-sm">{cfg.cols.map(([l, get]) => <div key={l} className="flex gap-2"><dt className="text-wood">{l}:</dt><dd>{get(r) ?? '—'}</dd></div>)}</dl>

  return (
    <div className="space-y-4">
      <PageHeader title={cfg.title} actions={<>
        <input className="input w-48" placeholder="Tìm kiếm…" value={query} onChange={(e) => setQuery(e.target.value)} />
        {cfg.add !== false && cfg.fields && supabase && <button className="btn-primary" onClick={add}>Thêm mới</button>}
      </>} />
      {cfg.card && !state && shown.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shown.map((r) => {
          const c = cfg.card(r)
          return (
            <article key={r[pk]} className="card overflow-hidden">
              {c.images?.[0] ? <img src={c.images[0]} alt={c.title} className="aspect-[4/3] w-full object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center bg-wood/10 text-sm text-wood">Chưa có ảnh</div>}
              <div className="space-y-1 p-4">
                <h2 className="text-lg font-semibold text-forest">{c.title}</h2>
                <div className="text-sm">{c.sub}</div>
                <button className="btn-ghost" onClick={() => setDetail(r)}>Chi tiết</button>
              </div>
            </article>
          )
        })}</div>
      ) : <div className="card overflow-x-auto">
        {state || !shown.length ? <p className="p-8 text-center text-sm text-wood">{state === 'loading' ? 'Đang tải…' : state || 'Chưa có dữ liệu.'}</p> : (
          <table className="w-full text-left text-sm">
            <thead><tr>{cfg.cols.map(([l]) => <th key={l} className="px-4 py-3">{l}</th>)}<th /></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r[pk]} className="border-t border-wood/10">
                {cfg.cols.map(([l, get]) => <td key={l} className="px-4 py-2">{get(r) ?? '—'}</td>)}
                <td className="space-x-2 whitespace-nowrap px-4 py-2 text-right">{buttons(r)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>}
      <Modal open={!!detail} title={detail ? cfg.card?.(detail).title : ''} onClose={() => setDetail(null)} size="lg">
        {detail && <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">{cfg.card(detail).images?.map((u) => <a key={u} href={safeUrl(u)} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="aspect-square w-full rounded-lg object-cover" /></a>)}</div>
          {info(detail)}
          <div className="flex flex-wrap gap-2">{buttons(detail)}</div>
        </div>}
      </Modal>
      {form && <FormModal form={form} onClose={() => setForm(null)} onDone={() => { setForm(null); load() }} />}
    </div>
  )
}
