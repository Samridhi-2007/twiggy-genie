import { AlertCircle, ArrowRight, LoaderCircle, Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'

export function BrandMark({ small = false }) {
  return <span className={`brand-mark ${small ? 'small' : ''}`} aria-hidden="true">
    <svg viewBox="0 0 40 40" fill="none"><path d="M20 32V17M20 24C10 24 7 17 8 9c8 0 14 4 14 13M21 19c0-9 5-13 13-14 1 8-3 14-13 16" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </span>
}

export function GenieIcon({ size = 19 }) {
  return <span className="genie-icon" aria-hidden="true"><Sparkles size={size} strokeWidth={1.8}/></span>
}

export function Loading({ text = 'Loading…' }) {
  return <div className="state-box" role="status"><LoaderCircle className="spin" size={23}/><span>{text}</span></div>
}

export function Notice({ children, action, onAction }) {
  return <div className="notice" role="status"><AlertCircle size={19}/><span>{children}</span>
    {action && <button className="text-button" onClick={onAction}>{action} <ArrowRight size={15}/></button>}
  </div>
}

export function Modal({ title, children, onClose, drawer = false }) {
  const dialog = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    dialog.current?.focus()
    return () => previous?.focus?.()
  }, [])
  return <div className="overlay" onMouseDown={onClose}>
    <section ref={dialog} tabIndex={-1} className={drawer ? 'dialog drawer' : 'dialog'} role="dialog" aria-modal="true" aria-label={title}
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => {
        if (e.key === 'Escape') onClose()
        if (e.key === 'Tab') {
          const fields = [...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]')]
          if (!fields.length) { e.preventDefault(); return }
          if (e.shiftKey && (document.activeElement === fields[0] || document.activeElement === dialog.current)) {
            e.preventDefault(); fields.at(-1).focus()
          } else if (!e.shiftKey && document.activeElement === fields.at(-1)) {
            e.preventDefault(); fields[0].focus()
          }
        }
      }}>
      <div className="dialog-head"><h2>{title}</h2><button className="close-button" onClick={onClose} aria-label="Close dialog">×</button></div>
      {children}
    </section>
  </div>
}
