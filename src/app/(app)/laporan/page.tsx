import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight, Info, Receipt, Wallet } from 'lucide-react'
import { BarList } from '@/components/charts/bar-list'
import { MonthlyChart } from '@/components/charts/monthly-chart'
import { EmptyState } from '@/components/ui/empty-state'
import { StatCard } from '@/components/ui/stat-card'
import { formatDate, formatIDR, formatMonth, formatNumber } from '@/lib/format'
import {
  getAvailableYears,
  getCategoryBreakdown,
  getMemberContributions,
  getMonthlySeries,
  getSummary,
} from '@/lib/queries'
import { PrintButton } from './print-button'
import { YearFilter } from './year-filter'
import styles from './laporan.module.css'

export const metadata: Metadata = { title: 'Laporan' }

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>
}) {
  const { tahun } = await searchParams
  const years = await getAvailableYears()

  // Tanpa pilihan tahun, laporan menampilkan seluruh riwayat. Rentangnya
  // dipakai untuk menyaring semua RPC di bawah sekaligus, sehingga angka di
  // kartu, grafik, dan tabel dijamin berasal dari periode yang sama.
  const year = tahun && years.includes(tahun) ? tahun : undefined
  const from = year ? `${year}-01-01` : undefined
  const to = year ? `${year}-12-31` : undefined

  const [summary, series, breakdown, contributions] = await Promise.all([
    getSummary(from, to),
    getMonthlySeries(from, to),
    getCategoryBreakdown(from, to),
    getMemberContributions(from, to),
  ])

  // Saldo berjalan dihitung dari deret bulanan yang sama dengan grafik, bukan
  // dari sumber lain — agar baris terakhir tabel selalu sama dengan kartu saldo.
  // Dijumlahkan ulang per baris alih-alih memakai penampung yang dimutasi:
  // jumlah barisnya sebanyak bulan, jadi biayanya tidak terasa, dan hasilnya
  // tidak bergantung pada urutan pemanggilan.
  const monthly = series.map((m, i) => ({
    month: m.month,
    income: Number(m.income),
    expense: Number(m.expense),
    running: series
      .slice(0, i + 1)
      .reduce((sum, x) => sum + Number(x.income) - Number(x.expense), 0),
  }))

  const contributors = contributions.filter((c) => Number(c.total) > 0)
  const nonContributors = contributions.filter((c) => Number(c.total) === 0)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Laporan keuangan</h1>
          <p className="text-caption">
            {year ? `Tahun ${year}` : 'Seluruh periode'} · {formatNumber(summary.tx_count)} transaksi
          </p>
        </div>

        <div className={styles.toolbar}>
          <YearFilter years={years} value={year} />
          <PrintButton />
        </div>
      </div>

      <div className="stat-grid">
        <StatCard
          label="Saldo kas"
          value={formatIDR(summary.balance)}
          hint={year ? `Selisih tahun ${year}` : 'Seluruh periode'}
          icon={Wallet}
          tone="tone-brand"
        />
        <StatCard
          label="Total pemasukan"
          value={formatIDR(summary.total_income)}
          icon={ArrowDownLeft}
          tone="tone-in"
        />
        <StatCard
          label="Total pengeluaran"
          value={formatIDR(summary.total_expense)}
          hint={Number(summary.total_expense) === 0 ? 'Belum ada pengeluaran' : undefined}
          icon={ArrowUpRight}
          tone="tone-out"
        />
        <StatCard
          label="Jumlah transaksi"
          value={formatNumber(summary.tx_count)}
          icon={Receipt}
          tone="tone-sky"
        />
      </div>

      <section className="card">
        <div className="card-header">
          <h2>Rekap per periode</h2>
        </div>

        {monthly.length === 0 ? (
          <EmptyState title="Belum ada transaksi pada periode ini" />
        ) : (
          <>
            <div className="card-body">
              <MonthlyChart data={series} />
            </div>

            <div className="table-wrap as-cards">
              <table className="table">
                <thead>
                  <tr>
                    <th>Periode</th>
                    <th className="cell-num">Pemasukan</th>
                    <th className="cell-num">Pengeluaran</th>
                    <th className="cell-num">Selisih</th>
                    <th className="cell-num">Saldo berjalan</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((m) => (
                    <tr key={m.month}>
                      <td className="cell-strong">{formatMonth(m.month)}</td>
                      <td data-label="Pemasukan" className="cell-num amount-in">
                        {formatIDR(m.income)}
                      </td>
                      <td data-label="Pengeluaran" className="cell-num amount-out">
                        {m.expense === 0 ? <span className="text-muted">—</span> : formatIDR(m.expense)}
                      </td>
                      <td data-label="Selisih" className="cell-num">
                        {formatIDR(m.income - m.expense)}
                      </td>
                      <td data-label="Saldo berjalan" className="cell-num">
                        {formatIDR(m.running)}
                      </td>
                    </tr>
                  ))}
                  <tr className={styles.totalRow}>
                    <td className="cell-strong">Total</td>
                    <td data-label="Pemasukan" className="cell-num">
                      {formatIDR(summary.total_income)}
                    </td>
                    <td data-label="Pengeluaran" className="cell-num">
                      {formatIDR(summary.total_expense)}
                    </td>
                    <td data-label="Selisih" className="cell-num">{formatIDR(summary.balance)}</td>
                    <td data-label="Saldo berjalan" className="cell-num">
                      {formatIDR(summary.balance)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className={styles.note}>
              <Info size={15} />
              <span>
                Periode mengikuti kolom Periode pada catatan, yaitu bulan yang dibayar — bukan
                tanggal setornya. Transaksi yang diarsipkan tidak ikut dihitung.
              </span>
            </p>
          </>
        )}
      </section>

      <div className={styles.split}>
        <section className="card">
          <div className="card-header">
            <h2>Rekap kategori</h2>
          </div>
          <div className="card-body">
            {breakdown.length === 0 ? (
              <EmptyState compact title="Belum ada kategori terpakai" />
            ) : (
              <BarList
                items={breakdown.map((b) => ({
                  key: b.category_id,
                  name: b.category_name,
                  value: b.total,
                  meta: `${formatNumber(b.tx_count)} transaksi · ${
                    b.category_type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'
                  }`,
                  tone: b.category_type === 'pemasukan' ? 'in' : 'out',
                }))}
              />
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Iuran per anggota</h2>
            <span className="badge tone-neutral">{formatNumber(contributors.length)} menyetor</span>
          </div>

          {contributors.length === 0 ? (
            <EmptyState compact title="Belum ada setoran pada periode ini" />
          ) : (
            <div className="table-wrap as-cards">
              <table className="table">
                <thead>
                  <tr>
                    <th>Anggota</th>
                    <th className="cell-num">Setoran</th>
                    <th className="cell-num">Total</th>
                    <th>Terakhir</th>
                  </tr>
                </thead>
                <tbody>
                  {contributors.map((c) => (
                    <tr key={c.member_id}>
                      <td className="cell-strong">{c.member_name}</td>
                      <td data-label="Setoran" className="cell-num">{formatNumber(c.tx_count)}</td>
                      <td data-label="Total" className="cell-num amount-in">{formatIDR(c.total)}</td>
                      <td data-label="Terakhir">{formatDate(c.last_paid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {nonContributors.length > 0 ? (
            <p className={styles.note}>
              <Info size={15} />
              <span>
                Belum menyetor pada periode ini:{' '}
                {nonContributors.map((c) => c.member_name).join(', ')}.
              </span>
            </p>
          ) : null}
        </section>
      </div>

      <p className={`text-caption ${styles.noPrint}`}>
        Butuh rincian per transaksi? Buka <Link href="/transaksi">halaman Transaksi</Link> dan
        gunakan saringan periode.
      </p>
    </div>
  )
}
