'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import styles from './ui.module.css'

export function Modal({
  open,
  title,
  subtitle,
  size = 'md',
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  subtitle?: string
  size?: 'sm' | 'md' | 'lg'
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  useEffect(() => {
    if (!open) return

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  // Portal baru dibuat setelah komponen terpasang di browser; merender null
  // di server mencegah ketidakcocokan hidrasi.
  if (!open || typeof document === 'undefined') return null

  const sizeClass = size === 'sm' ? styles.modalSm : size === 'lg' ? styles.modalLg : styles.modalMd

  return createPortal(
    <div
      className={styles.modalRoot}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={`${styles.modal} ${sizeClass}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className={styles.modalHead}>
          <div>
            <h2>{title}</h2>
            {subtitle ? <p className="text-caption">{subtitle}</p> : null}
          </div>
          <button className={styles.modalClose} type="button" aria-label="Tutup" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className={`${styles.modalBody} scroll-area`}>{children}</div>

        {footer ? <footer className={styles.modalFoot}>{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}
