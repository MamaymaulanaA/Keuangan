/**
 * Format tampilan.
 *
 * Seluruh tanggal ditampilkan dalam zona Asia/Jakarta, dan seluruh nominal
 * dalam Rupiah tanpa angka desimal (kas ini tidak pernah memakai sen).
 *
 * Nominal datang dari Postgres sebagai string numeric. Ia hanya diubah menjadi
 * number di sini, di ujung tampilan, setelah seluruh perhitungan selesai
 * dilakukan Postgres — sehingga tidak ada penjumlahan floating point di
 * JavaScript yang bisa menggeser angka.
 */
export const TZ = 'Asia/Jakarta'

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const rupiahWithCents = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** "15000.00" menjadi "Rp 15.000". Sen hanya ditampilkan bila memang ada. */
export function formatIDR(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Rp 0'
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 'Rp 0'
  return Number.isInteger(n) ? rupiah.format(n) : rupiahWithCents.format(n)
}

/** Rp 1.121.000 menjadi "1,1 jt" untuk label sumbu grafik yang sempit. */
export function formatCompactIDR(value: string | number): string {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n === 0) return '0'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1_000_000_000) return `${sign}${trimZero(abs / 1_000_000_000)} M`
  if (abs >= 1_000_000) return `${sign}${trimZero(abs / 1_000_000)} jt`
  if (abs >= 1_000) return `${sign}${trimZero(abs / 1_000)} rb`
  return `${sign}${abs}`
}

function trimZero(n: number): string {
  return n.toFixed(1).replace(/[.,]0$/, '').replace('.', ',')
}

export function formatNumber(value: number | string | null | undefined): string {
  const n = typeof value === 'number' ? value : Number(value ?? 0)
  return new Intl.NumberFormat('id-ID').format(Number.isFinite(n) ? n : 0)
}

/**
 * Tanggal kolom `date` Postgres ("2026-04-11").
 *
 * Sengaja dipotong manual dan bukan lewat `new Date(...)`: sebuah tanggal
 * tanpa jam diperlakukan sebagai tengah malam UTC oleh JavaScript, sehingga
 * di mesin yang zona waktunya di belakang UTC ia mundur sehari. Untuk catatan
 * keuangan, tanggal transaksi yang meleset sehari tidak bisa ditoleransi.
 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '-'
  const [y, m, d] = value.slice(0, 10).split('-')
  if (!y || !m || !d) return '-'
  return `${d} ${MONTHS_SHORT[Number(m) - 1] ?? m} ${y}`
}

/** "2026-04-01" menjadi "April 2026". */
export function formatMonth(value: string | null | undefined): string {
  if (!value) return '-'
  const [y, m] = value.slice(0, 10).split('-')
  if (!y || !m) return '-'
  return `${MONTHS[Number(m) - 1] ?? m} ${y}`
}

/** "2026-04-01" menjadi "Apr 26" untuk label grafik. */
export function formatMonthShort(value: string): string {
  const [y, m] = value.slice(0, 10).split('-')
  if (!y || !m) return value
  return `${MONTHS_SHORT[Number(m) - 1] ?? m} ${y.slice(2)}`
}

/** timestamptz menjadi "11 Apr 2026, 14.30" dalam WIB. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TZ,
  }).format(d)
}

/** Tanggal hari ini di WIB sebagai "YYYY-MM-DD", untuk nilai awal form. */
export function todayInJakarta(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TZ,
  }).format(new Date())
  return parts
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase()
}

export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const

export const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
] as const
