import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatNumber } from '@/lib/format'
import styles from './ui.module.css'

/**
 * Paginasi berbasis tautan, bukan tombol ber-JavaScript.
 *
 * Setiap halaman punya URL sendiri, sehingga bisa dibagikan, di-bookmark, dan
 * tetap berfungsi saat tombol "kembali" browser ditekan — tiga hal yang hilang
 * kalau nomor halaman hanya disimpan di state komponen.
 */
export function Pagination({
  page,
  perPage,
  total,
  basePath,
  params,
}: {
  page: number
  perPage: number
  total: number
  basePath: string
  params: Record<string, string | undefined>
}) {
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const from = total === 0 ? 0 : (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)

  function href(target: number): string {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && k !== 'page') q.set(k, v)
    }
    if (target > 1) q.set('page', String(target))
    const qs = q.toString()
    return qs ? `${basePath}?${qs}` : basePath
  }

  const items = pageItems(page, totalPages)

  return (
    <nav className={styles.pager} aria-label="Paginasi">
      <p className={styles.pagerInfo}>
        Menampilkan{' '}
        <strong>
          {formatNumber(from)}–{formatNumber(to)}
        </strong>{' '}
        dari <strong>{formatNumber(total)}</strong>
      </p>

      {totalPages > 1 ? (
        <div className={styles.pagerControls}>
          {page > 1 ? (
            <Link className={styles.pagerBtn} href={href(page - 1)} aria-label="Halaman sebelumnya">
              <ChevronLeft size={16} />
            </Link>
          ) : (
            <button className={styles.pagerBtn} disabled aria-label="Halaman sebelumnya">
              <ChevronLeft size={16} />
            </button>
          )}

          {items.map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className={`${styles.pagerBtn} ${styles.pagerGap}`}>
                …
              </span>
            ) : p === page ? (
              <span
                key={p}
                className={`${styles.pagerBtn} ${styles.pagerBtnActive}`}
                aria-current="page"
              >
                {p}
              </span>
            ) : (
              <Link key={p} className={styles.pagerBtn} href={href(p)}>
                {p}
              </Link>
            ),
          )}

          {page < totalPages ? (
            <Link className={styles.pagerBtn} href={href(page + 1)} aria-label="Halaman berikutnya">
              <ChevronRight size={16} />
            </Link>
          ) : (
            <button className={styles.pagerBtn} disabled aria-label="Halaman berikutnya">
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      ) : null}
    </nav>
  )
}

/** Deret nomor halaman dengan elipsis untuk dataset besar. */
function pageItems(current: number, last: number): (number | '…')[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1)

  const out: (number | '…')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(last - 1, current + 1)
  if (start > 2) out.push('…')
  for (let i = start; i <= end; i++) out.push(i)
  if (end < last - 1) out.push('…')
  out.push(last)
  return out
}
