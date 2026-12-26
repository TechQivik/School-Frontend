import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { api } from '../../api/client'
import { capWords } from '../../utils/format'

// Notifications page: inventory items at or below their minimum stock, shown above the school notices.
export default function LowStockPanel() {
  const [data, setData] = useState(null)
  const navigate = useNavigate()
  useEffect(() => { api('/school/inventory/low-stock').then(r => setData(r.data)).catch(() => setData({ count: 0, items: [] })) }, [])
  if (!data?.count) return null
  return <section className="panel low-stock-page-panel">
    <div className="low-stock-page-heading"><AlertTriangle size={18} /><strong>Low stock alert</strong><span>{data.count} item{data.count === 1 ? '' : 's'} at or below the minimum stock</span>
      <button type="button" className="secondary-button" onClick={() => navigate('/school/inventory')}>Open inventory</button></div>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>Item</th><th>In stock</th><th>Minimum</th><th>Short by</th></tr></thead>
      <tbody>{data.items.map(i => <tr key={i._id}><td><strong>{capWords(i.name)}</strong>{i.category && <span className="muted-line">{i.category}</span>}</td><td>{i.quantity}{i.unit ? ` ${i.unit}` : ''}</td><td>{i.minStock}</td><td className="danger-text">{i.shortBy || Math.max(0, (i.minStock || 0) - (i.quantity || 0))}</td></tr>)}</tbody></table></div>
  </section>
}
