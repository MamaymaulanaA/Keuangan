import { formatIDR } from '@/lib/format'
import styles from './chart.module.css'

export type BarItem = {
  key: string
  name: string
  value: string
  meta?: string
  tone?: 'in' | 'out' | 'brand'
}

/**
 * Daftar batang horizontal untuk rekap kategori dan kontribusi anggota.
 *
 * Dipilih ketimbang diagram lingkaran karena datanya memang berupa
 * perbandingan besaran antar-nama, dan panjang batang jauh lebih mudah
 * dibandingkan mata daripada sudut juring.
 */
export function BarList({ items }: { items: BarItem[] }) {
  const peak = Math.max(...items.map((i) => Number(i.value)), 0)

  return (
    <div className={styles.bars}>
      {items.map((item) => {
        const value = Number(item.value)
        const color =
          item.tone === 'out' ? 'var(--out)' : item.tone === 'in' ? 'var(--in)' : 'var(--brand)'
        return (
          <div key={item.key} className={styles.barsRow}>
            <div className={styles.barsHead}>
              <span className={styles.barsName}>{item.name}</span>
              <span className={styles.barsValue}>{formatIDR(item.value)}</span>
            </div>
            <div className={styles.barsTrack}>
              <div
                className={styles.barsFill}
                style={{
                  width: `${peak > 0 ? Math.max((value / peak) * 100, value > 0 ? 2 : 0) : 0}%`,
                  background: color,
                }}
              />
            </div>
            {item.meta ? <span className={styles.barsMeta}>{item.meta}</span> : null}
          </div>
        )
      })}
    </div>
  )
}
