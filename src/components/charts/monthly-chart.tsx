import { formatCompactIDR, formatIDR, formatMonthShort } from '@/lib/format'
import type { MonthlyPoint } from '@/lib/types'
import { EmptyState } from '@/components/ui/empty-state'
import { BarChart3 } from 'lucide-react'
import styles from './chart.module.css'

/**
 * Pemasukan dan pengeluaran per periode.
 *
 * Seluruh angkanya berasal dari RPC monthly_series — tidak ada satu pun nilai
 * yang ditulis di berkas ini. Bila kas belum punya pengeluaran, batang merahnya
 * memang tidak muncul; itu keadaan yang sebenarnya, bukan grafik yang rusak.
 */
export function MonthlyChart({ data }: { data: MonthlyPoint[] }) {
  if (data.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        compact
        title="Belum ada transaksi"
        description="Grafik muncul begitu ada transaksi tercatat."
      />
    )
  }

  const values = data.flatMap((d) => [Number(d.income), Number(d.expense)])
  const peak = Math.max(...values, 0)
  // Skala dibulatkan ke atas ke kelipatan yang enak dibaca, supaya label sumbu
  // tidak berupa angka ganjil seperti "431.000".
  const top = niceCeiling(peak)
  const ticks = [0, top / 4, top / 2, (top * 3) / 4, top]

  return (
    <div className={styles.chart}>
      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.swatch} style={{ background: 'var(--in)' }} />
          Pemasukan
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatch} style={{ background: 'var(--out)' }} />
          Pengeluaran
        </span>
      </div>

      <div className={styles.plot}>
        <div className={styles.grid} aria-hidden>
          {ticks.map((t) => (
            <div key={t} className={styles.gridLine}>
              <span className={styles.gridLabel}>{formatCompactIDR(t)}</span>
            </div>
          ))}
        </div>

        {data.map((d) => {
          const income = Number(d.income)
          const expense = Number(d.expense)
          return (
            <div key={d.month} className={styles.col}>
              <div
                className={`${styles.bar} ${income > 0 ? styles.barIn : styles.barEmpty}`}
                style={{ height: `${top > 0 ? (income / top) * 100 : 0}%` }}
                title={`${formatMonthShort(d.month)} · Pemasukan ${formatIDR(d.income)}`}
              />
              <div
                className={`${styles.bar} ${expense > 0 ? styles.barOut : styles.barEmpty}`}
                style={{ height: `${top > 0 ? (expense / top) * 100 : 0}%` }}
                title={`${formatMonthShort(d.month)} · Pengeluaran ${formatIDR(d.expense)}`}
              />
            </div>
          )
        })}
      </div>

      <div className={styles.axis}>
        {data.map((d) => (
          <span key={d.month} className={styles.axisLabel}>
            {formatMonthShort(d.month)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** 431.000 menjadi 450.000; 1.121.000 menjadi 1.200.000. */
function niceCeiling(value: number): number {
  if (value <= 0) return 0
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = magnitude / 2
  return Math.ceil(value / step) * step
}
