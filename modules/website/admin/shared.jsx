// Website workspace: data hook, media picker and the field editors used by the page builder.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react'
import { api } from '../../../api/client'
import { Modal } from '../../../components/common/ui'
import { mediaSrc } from '../SiteRenderer'
import './admin.css'

export function useWebsite() {
  const [data, setData] = useState(null), [err, setErr] = useState('')
  const load = useCallback(() => api('/school/website').then(r => { setData(r.data); setErr('') }).catch(e => setErr(e.message)), [])
  useEffect(() => { load() }, [load])
  return { data, err, reload: load, setData }
}
export const publicUrl = (path) => `${window.location.origin}${path}`

/** Resize an image file in the browser (max 1800 px, JPEG/WebP) before upload. */
export function readFile(file) {
  return new Promise((ok, bad) => {
    if (file.type === 'application/pdf') { if (file.size > 4 * 1048576) return bad(new Error('PDF must be 4 MB or smaller.')); const r = new FileReader(); r.onload = () => ok({ dataUrl: r.result }); r.onerror = () => bad(new Error('Could not read the file.')); r.readAsDataURL(file); return }
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return bad(new Error('Choose a JPG, PNG, WebP, GIF or PDF file.'))
    if (file.type === 'image/gif') { if (file.size > 1.5 * 1048576) return bad(new Error('GIF must be 1.5 MB or smaller.')); const r = new FileReader(); r.onload = () => ok({ dataUrl: r.result }); r.readAsDataURL(file); return }
    const img = new Image(), url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas')
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url)
      const keepPng = file.type === 'image/png' && c.width * c.height < 400000
      let q = 0.82, out = c.toDataURL(keepPng ? 'image/png' : 'image/jpeg', q)
      while (out.length > 1.9e6 && q > 0.4) { q -= 0.12; out = c.toDataURL('image/jpeg', q) }
      ok({ dataUrl: out, width: c.width, height: c.height })
    }
    img.onerror = () => bad(new Error('Could not open the image.'))
    img.src = url
  })
}
export async function uploadFiles(files, folder = 'General') {
  const done = []
  for (const f of files) { const r = await readFile(f); const res = await api('/school/website/media', { method: 'POST', body: { ...r, name: f.name, folder } }); done.push(res.data.item) }
  return done
}

export function MediaPicker({ onPick, onClose, kind = 'IMAGE' }) {
  const [items, setItems] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [url, setUrl] = useState('')
  const load = () => api('/school/website/media').then(r => setItems(r.data.items)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const up = async e => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (!fs.length) return; setBusy(true); setErr(''); try { const d = await uploadFiles(fs); await load(); if (d.length === 1) onPick(d[0].ref) } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const shown = (items || []).filter(m => kind === 'ANY' || m.kind === kind)
  return <Modal title={kind === 'DOCUMENT' ? 'Choose a file' : 'Choose an image'} subtitle="Upload new or pick from your media library" onClose={onClose} wide>
    <div className="wsa-picker-top">
      <label className="primary-button"><Upload size={15} /> {busy ? 'Uploading…' : 'Upload'}<input type="file" hidden multiple accept={kind === 'DOCUMENT' ? 'application/pdf' : 'image/*'} onChange={up} disabled={busy} /></label>
      <input className="plain-input" placeholder="…or paste an https:// image link" value={url} onChange={e => setUrl(e.target.value)} />
      <button className="secondary-button" disabled={!/^https:\/\//.test(url)} onClick={() => onPick(url)}>Use link</button>
    </div>
    {err && <p className="form-error">{err}</p>}
    {!items ? <p className="muted-line">Loading…</p> : !shown.length ? <p className="muted-line">No files yet. Upload one.</p> :
      <div className="wsa-media-grid">{shown.map(m => <button key={m._id} type="button" className="wsa-media" onClick={() => onPick(m.ref)} title={m.name}>
        {m.kind === 'IMAGE' ? <img src={mediaSrc(m.url)} alt={m.alt || m.name} loading="lazy" /> : <span className="wsa-doc">📄</span>}<small>{m.name}</small></button>)}</div>}
  </Modal>
}

export function ImageField({ value, onChange, kind = 'IMAGE', disabled }) {
  const [open, setOpen] = useState(false)
  const src = mediaSrc(value)
  return <div className="wsa-imgfield">
    {kind === 'IMAGE' ? (src ? <img src={src} alt="" /> : <div className="wsa-img-empty"><ImagePlus size={18} /></div>) : <div className="wsa-img-empty">{value ? '📄' : '—'}</div>}
    <div className="wsa-imgfield-btns"><button type="button" className="secondary-button" disabled={disabled} onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</button>{value && <button type="button" className="icon-button" disabled={disabled} title="Remove" onClick={() => onChange('')}><X size={15} /></button>}</div>
    {open && <MediaPicker kind={kind} onClose={() => setOpen(false)} onPick={v => { onChange(v); setOpen(false) }} />}
  </div>
}

function LinkField({ value, onChange, pages }) {
  const id = useRef(`wl${Math.random().toString(36).slice(2, 8)}`).current
  return <><input className="plain-input" list={id} value={value || ''} onChange={e => onChange(e.target.value)} placeholder="/admissions or https://…" />
    <datalist id={id}>{(pages || []).map(p => <option key={p.slug} value={p.isHome ? '/' : `/${p.slug}`}>{p.title}</option>)}<option value="#">Same page (top)</option></datalist></>
}

/** One field of a section, by its type from the component catalogue. */
export function Field({ f, value, onChange, pages, locked }) {
  const [key, label, type, opts] = f
  const lab = <span className="wsa-flabel">{label}</span>
  if (type === 'toggle') return <label className="wsa-check"><input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} /> {label}</label>
  if (type === 'list') return <ListField label={label} sub={opts} value={value || []} onChange={onChange} pages={pages} locked={locked} />
  return <label className="wsa-field">{lab}
    {type === 'textarea' ? <textarea className="plain-input" rows={key === 'text' || key === 'text2' ? 5 : 3} value={value || ''} onChange={e => onChange(e.target.value)} />
      : type === 'image' ? <ImageField value={value} onChange={onChange} kind={key === 'file' ? 'DOCUMENT' : 'IMAGE'} />
        : type === 'link' ? <LinkField value={value} onChange={onChange} pages={pages} />
          : type === 'number' ? <input className="plain-input" type="number" value={value ?? ''} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
            : type === 'select' ? <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}>{(opts || []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              : <input className="plain-input" value={value || ''} onChange={e => onChange(e.target.value)} />}
  </label>
}
function ListField({ label, sub, value, onChange, pages }) {
  const [open, setOpen] = useState(0)
  const set = (i, k, v) => onChange(value.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const move = (i, d) => { const a = [...value]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); onChange(a); setOpen(i + d) }
  const title = x => x?.title || x?.name || x?.label || x?.q || x?.caption || (x?.image ? 'Image' : 'Item')
  return <div className="wsa-list"><div className="wsa-flabel">{label} <small>({value.length})</small></div>
    {value.map((x, i) => <div key={i} className={`wsa-list-item ${open === i ? 'open' : ''}`}>
      <div className="wsa-list-head" onClick={() => setOpen(open === i ? -1 : i)}>{open === i ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        {x?.image && <img src={mediaSrc(x.image)} alt="" />}<span>{i + 1}. {title(x)}</span>
        <span className="wsa-list-tools" onClick={e => e.stopPropagation()}><button type="button" disabled={!i} onClick={() => move(i, -1)} title="Up"><ArrowUp size={13} /></button><button type="button" disabled={i === value.length - 1} onClick={() => move(i, 1)} title="Down"><ArrowDown size={13} /></button><button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} title="Remove"><Trash2 size={13} /></button></span></div>
      {open === i && <div className="wsa-list-body">{sub.map(sf => <Field key={sf[0]} f={sf} value={x?.[sf[0]]} onChange={v => set(i, sf[0], v)} pages={pages} />)}</div>}
    </div>)}
    <button type="button" className="secondary-button wsa-add" disabled={value.length >= 40} onClick={() => { onChange([...value, {}]); setOpen(value.length) }}><Plus size={14} /> Add item</button>
  </div>
}

export const StatusChip = ({ s }) => <span className={`wsa-chip ${s}`}>{{ DRAFT: 'Draft', PUBLISHED: 'Published', UNPUBLISHED: 'Hidden', LIVE: 'Live', OFFLINE: 'Offline', NEW: 'New', CONTACTED: 'Contacted', CLOSED: 'Closed' }[s] || s}</span>
