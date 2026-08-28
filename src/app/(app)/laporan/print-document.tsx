import { formatDate, formatIDR, formatMonth, formatNumber, MONTHS } from '@/lib/format'
import type {
  CategoryBreakdown,
  FinanceSummary,
  MemberContributionPeriod,
  MonthlyPoint,
} from '@/lib/types'
import styles from './print.module.css'

/**
 * Dokumen laporan untuk dicetak di kertas A4.
 *
 * Sengaja disusun terpisah dari tampilan layar, bukan menyembunyikan sebagian
 * halaman lalu berharap sisanya rapi. Yang dibutuhkan kertas berbeda dari yang
 * dibutuhkan layar: kop, nomor urut, kolom yang muat dalam satu lebar tetap,
 * dan blok tanda tangan yang tidak boleh terbelah antar-halaman.
 *
 * Seluruh angkanya berasal dari data yang sama dengan yang tampil di layar —
 * tidak ada perhitungan kedua yang bisa melenceng darinya.
 */
export function PrintDocument({
  range,
  opening,
  summary,
  series,
  breakdown,
  members,
}: {
  range: { from?: string; to?: string }
  opening: FinanceSummary
  summary: FinanceSummary
  series: MonthlyPoint[]
  breakdown: CategoryBreakdown[]
  members: MemberContributionPeriod[]
}) {
  const paid = members.filter((m) => m.tx_count > 0)
  const unpaid = members.filter((m) => m.tx_count === 0)

  const openingBalance = Number(opening.balance)
  const closingBalance = openingBalance + Number(summary.balance)

  const officer = (role: string) =>
    members.find((m) => m.position_name.toLowerCase() === role.toLowerCase())

  return (
    <article className={`print-only ${styles.doc}`}>
      <header className={styles.head}>
        <h1 className={styles.title}>LAPORAN KEUANGAN</h1>
        <p className={styles.org}>Kas Pemuda JL Gede</p>
        <p className={styles.period}>Periode: {describeRange(range)}</p>
        <p className={styles.printedAt}>Dicetak {formatDate(todayISO())}</p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>A. Ringkasan</h2>
        <table className={styles.summary}>
          <tbody>
            <tr>
              <td>Saldo awal periode</td>
              <td>{formatIDR(openingBalance)}</td>
            </tr>
            <tr>
              <td>Pemasukan</td>
              <td>{formatIDR(summary.total_income)}</td>
            </tr>
            <tr>
              <td>Pengeluaran</td>
              <td>{formatIDR(summary.total_expense)}</td>
            </tr>
            <tr>
              <td>Jumlah transaksi</td>
              <td>{formatNumber(summary.tx_count)}</td>
            </tr>
            <tr>
              <td>Saldo akhir periode</td>
              <td>{formatIDR(closingBalance)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {series.length > 0 ? (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>B. Rekap per periode</h2>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Periode</th>
                <th className={styles.num}>Pemasukan</th>
                <th className={styles.num}>Pengeluaran</th>
                <th className={styles.num}>Selisih</th>
                <th className={styles.num}>Saldo berjalan</th>
              </tr>
            </thead>
            <tbody>
              {series.map((m, i) => {
                const income = Number(m.income)
                const expense = Number(m.expense)
                const running =
                  openingBalance +
                  series
                    .slice(0, i + 1)
                    .reduce((sum, x) => sum + Number(x.income) - Number(x.expense), 0)
                return (
                  <tr key={m.month}>
                    <td>{formatMonth(m.month)}</td>
                    <td className={styles.num}>{formatIDR(income)}</td>
                    <td className={styles.num}>{expense === 0 ? '—' : formatIDR(expense)}</td>
                    <td className={styles.num}>{formatIDR(income - expense)}</td>
                    <td className={styles.num}>{formatIDR(running)}</td>
                  </tr>
                )
              })}
              <tr className={styles.totalRow}>
                <td>Total</td>
                <td className={styles.num}>{formatIDR(summary.total_income)}</td>
                <td className={styles.num}>{formatIDR(summary.total_expense)}</td>
                <td className={styles.num}>{formatIDR(summary.balance)}</td>
                <td className={styles.num}>{formatIDR(closingBalance)}</td>
              </tr>
            </tbody>
          </table>
        </section>
      ) : null}

      {breakdown.length > 0 ? (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>C. Rekap kategori</h2>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Kategori</th>
                <th>Jenis</th>
                <th className={styles.num}>Transaksi</th>
                <th className={styles.num}>Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((b) => (
                <tr key={b.category_id}>
                  <td>{b.category_name}</td>
                  <td>{b.category_type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</td>
                  <td className={styles.num}>{formatNumber(b.tx_count)}</td>
                  <td className={styles.num}>{formatIDR(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          D. Anggota yang sudah menyetor ({formatNumber(paid.length)} orang)
        </h2>
        {paid.length === 0 ? (
          <p className={styles.unpaid}>Belum ada setoran pada periode ini.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: '8mm' }} className={styles.center}>
                  No
                </th>
                <th>Nama</th>
                <th>Jabatan</th>
                <th>Bulan yang dibayar</th>
                <th className={styles.num}>Setoran</th>
                <th className={styles.num}>Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {paid.map((m, i) => (
                <tr key={m.member_id}>
                  <td className={styles.center}>{i + 1}</td>
                  <td>{m.member_name}</td>
                  <td>{m.position_name}</td>
                  <td>{m.months_paid.map(shortMonth).join(', ')}</td>
                  <td className={styles.num}>{formatNumber(m.tx_count)}</td>
                  <td className={styles.num}>{formatIDR(m.total)}</td>
                </tr>
              ))}
              <tr className={styles.totalRow}>
                <td colSpan={4}>Total setoran anggota</td>
                <td className={styles.num}>
                  {formatNumber(paid.reduce((n, m) => n + m.tx_count, 0))}
                </td>
                <td className={styles.num}>
                  {formatIDR(paid.reduce((n, m) => n + Number(m.total), 0))}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          E. Anggota yang belum menyetor ({formatNumber(unpaid.length)} orang)
        </h2>
        {unpaid.length === 0 ? (
          <p className={styles.unpaid}>Seluruh anggota sudah menyetor pada periode ini.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: '8mm' }} className={styles.center}>
                  No
                </th>
                <th>Nama</th>
                <th>Jabatan</th>
                <th>Status</th>
                <th>Setoran terakhir</th>
              </tr>
            </thead>
            <tbody>
              {unpaid.map((m, i) => (
                <tr key={m.member_id}>
                  <td className={styles.center}>{i + 1}</td>
                  <td>{m.member_name}</td>
                  <td>{m.position_name}</td>
                  <td>{m.status}</td>
                  <td>{m.last_paid ? formatDate(m.last_paid) : 'Belum pernah'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className={styles.note}>
          Daftar ini dihitung dari kolom Periode, yaitu bulan yang dibayar — bukan tanggal
          setornya. Transaksi yang diarsipkan tidak ikut dihitung.
        </p>
      </section>

      <footer className={styles.signatures}>
        <p className={styles.signDate}>{formatDate(todayISO())}</p>
        <div className={styles.signRow}>
          {(['Ketua', 'Sekretaris', 'Bendahara'] as const).map((role) => {
            const person = officer(role)
            return (
              <div key={role} className={styles.sign}>
                <p className={styles.signRole}>{role}</p>
                <p className={styles.signName}>{person?.member_name ?? '(  )'}</p>
                {person ? <p className={styles.signCode}>{person.member_code}</p> : null}
              </div>
            )
          })}
        </div>
      </footer>
    </article>
  )
}

/** "2026-07" menjadi "Jul 26", untuk kolom daftar bulan yang sempit. */
function shortMonth(value: string): string {
  const [y, m] = value.split('-')
  const nama = MONTHS[Number(m) - 1]?.slice(0, 3) ?? m
  return `${nama} ${y?.slice(2)}`
}

export function describeRange(range: { from?: string; to?: string }): string {
  if (!range.from && !range.to) return 'Seluruh periode'
  if (range.from && range.to) {
    if (range.from === range.to) return formatMonth(`${range.from}-01`)
    const [fy, fm] = range.from.split('-')
    const [ty, tm] = range.to.split('-')
    // Setahun penuh punya nama sendiri; menyebutnya "Januari 2026 – Desember
    // 2026" benar tetapi lebih panjang tanpa menambah kejelasan.
    if (fy === ty && fm === '01' && tm === '12') return `Tahun ${fy}`
    return `${formatMonth(`${range.from}-01`)} – ${formatMonth(`${range.to}-01`)}`
  }
  if (range.from) return `Sejak ${formatMonth(`${range.from}-01`)}`
  return `Sampai ${formatMonth(`${range.to}-01`)}`
}

function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date())
}
