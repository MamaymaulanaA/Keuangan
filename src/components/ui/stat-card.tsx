import type { LucideIcon } from 'lucide-react'
import styles from './ui.module.css'

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'tone-sky',
}: {
  label: string
  value: string
  hint?: string
  icon: LucideIcon
  tone?: string
}) {
  return (
    <div className={`${styles.stat} ${tone}`}>
      <span className={styles.statIcon}>
        <Icon size={18} strokeWidth={2} />
      </span>
      <span className={styles.statText}>
        <span className={styles.statValue}>{value}</span>
        <span className={styles.statLabel}>{label}</span>
        {hint ? <span className={styles.statHint}>{hint}</span> : null}
      </span>
    </div>
  )
}
