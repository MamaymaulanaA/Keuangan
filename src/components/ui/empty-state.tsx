import { Inbox, type LucideIcon } from 'lucide-react'
import styles from './ui.module.css'

/**
 * Dipakai apa adanya ketika memang tidak ada data — bukan tempat menaruh
 * contoh. Kas ini belum punya satu pun pengeluaran, dan halaman yang
 * bersangkutan memang harus mengatakan itu, bukan menampilkan angka karangan.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title = 'Belum ada data',
  description,
  compact = false,
  action,
}: {
  icon?: LucideIcon
  title?: string
  description?: string
  compact?: boolean
  action?: React.ReactNode
}) {
  return (
    <div className={`${styles.empty} ${compact ? styles.emptyCompact : ''}`}>
      <span className={styles.emptyMark}>
        <svg className={styles.emptyBg} viewBox="0 0 64 64" fill="none" aria-hidden focusable="false">
          <circle cx="32" cy="32" r="31" stroke="currentColor" strokeDasharray="3 4" />
        </svg>
        <Icon size={compact ? 18 : 20} strokeWidth={1.75} />
      </span>

      <span className={styles.emptyTitle}>{title}</span>
      {description ? <span className={styles.emptyDesc}>{description}</span> : null}
      {action ? <div className={styles.emptyAction}>{action}</div> : null}
    </div>
  )
}
