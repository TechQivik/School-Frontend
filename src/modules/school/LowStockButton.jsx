import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { Modal } from '../../components/common/ui'
import { capWords } from '../../utils/format'
import { api } from '../../api/client'

// Inventory: web notification for items at or below their minimum stock.
export default function LowStockButton({ refresh }) {
  const [data, setData] = useState(null), [open, setOpen] = useState(false)
  useEffect(() => { let live = true; api('/school/inventory/low-stock').then(r => live && setData(r.data)).catch(() => live && setData({ count: 0, items: [] })); return () => { live = false } }, [refresh])
  const n = data?.count || 0
  return <>
    <button className="secondary-button" style={{ position: 'relative', ...(n ? { borderColor: '#f3c4c4', color: '#c53030' } : {}) }} onClick={() => setOpen(true)} title="Items at or below minimum stock">
      <Bell size={16} /> Low stock{n > 0 && <span style={{ background: '#c53030', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', marginLeft: 6 }}>{n}</span>}</button>
    {open && <Modal title="Low stock alerts" subtitle={n ? `${n} item(s) at or below their minimum stock` : undefined} onClose={() => setOpen(false)}>
      {!n ? <div className="empty-state">All items are above their minimum stock.</div> :
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Item</th><th>In stock</th><th>Minimum</th><th>Order at least</th></tr></thead>
          <tbody>{data.items.map(i => <tr key={i._id}><td><strong>{capWords(i.name)}</strong>{i.category && <span className="muted-line">{capWords(i.category)}</span>}</td>
            <td><strong className="danger-text">{i.quantity}{i.unit ? ` ${i.unit}` : ''}</strong></td><td>{i.minStock}</td><td>{i.shortBy || '—'}</td></tr>)}</tbody></table></div>}
      <div className="modal-actions"><button type="button" className="primary-button" onClick={() => setOpen(false)}>Close</button></div>
    </Modal>}
  </>
}
