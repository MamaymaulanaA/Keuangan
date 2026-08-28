import styles from './loading.module.css'

/**
 * Ditampilkan Next.js seketika saat menu ditekan, sebelum data halaman
 * berikutnya selesai diambil.
 *
 * Tanpa berkas ini, browser diam di halaman lama sampai seluruh query selesai
 * — sehingga klik terasa tidak direspons walaupun sebenarnya sedang berjalan.
 * Keberadaannya juga membuat Next.js sanggup mem-prefetch rute dinamis saat
 * tautan disentuh.
 */
export default function Loading() {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Memuat halaman">
      <div className={styles.head}>
        <div className={styles.bar} style={{ width: 180, height: 22 }} />
        <div className={styles.bar} style={{ width: 260, height: 12 }} />
      </div>

      <div className={styles.stats}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.statCard}>
            <div className={styles.circle} style={{ width: 40, height: 40, borderRadius: 10 }} />
            <div className={styles.statText}>
              <div className={styles.bar} style={{ width: '70%', height: 18 }} />
              <div className={styles.bar} style={{ width: '45%' }} />
            </div>
          </div>
        ))}
      </div>

      <div className={styles.card}>
        <div className={styles.cardHead}>
          <div className={styles.bar} style={{ width: 200, height: 14 }} />
        </div>
        <div className={styles.rows}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={styles.row}>
              <div className={styles.circle} style={{ width: 28, height: 28 }} />
              <div className={styles.bar} style={{ flex: 2 }} />
              <div className={styles.bar} style={{ flex: 1 }} />
              <div className={styles.bar} style={{ width: 90 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
