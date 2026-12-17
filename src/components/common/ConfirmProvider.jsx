import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null)
  const resolveRef = useRef(null)

  const confirm = useCallback((message, options = {}) => new Promise(resolve => {
    resolveRef.current = resolve
    setDialog({ message, title: options.title || 'Please confirm', confirmLabel: options.confirmLabel || 'Continue', destructive: !!options.destructive })
  }), [])

  const finish = useCallback(result => {
    resolveRef.current?.(result)
    resolveRef.current = null
    setDialog(null)
  }, [])

  useEffect(() => {
    if (!dialog) return undefined
    const onKeyDown = event => {
      if (event.key === 'Escape') finish(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dialog, finish])

  return <ConfirmContext.Provider value={confirm}>
    {children}
    {dialog && <div className="confirm-backdrop" onMouseDown={event => event.target === event.currentTarget && finish(false)}>
      <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
        <button type="button" className="confirm-close" aria-label="Close confirmation" onClick={() => finish(false)}><X size={18} /></button>
        <span className={`confirm-icon ${dialog.destructive ? 'destructive' : ''}`}><AlertTriangle size={22} /></span>
        <h2 id="confirm-title">{dialog.title}</h2>
        <p id="confirm-message">{dialog.message}</p>
        <div className="confirm-actions">
          <button type="button" className="secondary-button" onClick={() => finish(false)}>Cancel</button>
          <button type="button" className={`primary-button ${dialog.destructive ? 'confirm-danger' : ''}`} onClick={() => finish(true)}>{dialog.confirmLabel}</button>
        </div>
      </section>
    </div>}
  </ConfirmContext.Provider>
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm must be used inside ConfirmProvider.')
  return confirm
}
