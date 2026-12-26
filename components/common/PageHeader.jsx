import { Download, FileSpreadsheet, FileText } from 'lucide-react'
import { downloadVisibleTableExcel, downloadVisibleTablePdf } from './ui'

export default function PageHeader({ eyebrow, title, description, action, exportable = true }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div><div className="heading-action">{action}{exportable && <><button type="button" className="secondary-button" title="Download this report as Excel" onClick={() => downloadVisibleTableExcel(title)}><FileSpreadsheet size={16} /> Excel</button><button type="button" className="secondary-button" title="Download or print this report as PDF" onClick={() => downloadVisibleTablePdf(title)}><FileText size={16} /> PDF</button></>}</div></div>
}
