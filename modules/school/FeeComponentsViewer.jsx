export default function FeeComponentsViewer({ values }) {
  const components = values.components || []
  return <div className="table-scroll">
    <table className="data-table">
      <thead><tr><th>Component</th><th>Amount</th><th>Due date</th></tr></thead>
      <tbody>{components.map((component, index) => <tr key={index}>
        <td>{component.title || '—'}</td>
        <td>₹{Number(component.amount || 0).toLocaleString('en-IN')}</td>
        <td>{component.dueDate ? new Date(component.dueDate).toLocaleDateString('en-IN') : '—'}</td>
      </tr>)}</tbody>
    </table>
    {!components.length && <div className="empty-state">No components have been added to this fee structure.</div>}
  </div>
}
