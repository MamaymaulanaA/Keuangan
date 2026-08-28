import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight, Info, Receipt, Wallet } from 'lucide-react'
import { BarList } from '@/components/charts/bar-list'
import { MonthlyChart } from '@/components/charts/monthly-chart'
import { EmptyState } from '@/components/ui/empty-state'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { StatCard } from '@/components/ui/stat-card'
import { formatDate, formatIDR, formatMonth, formatNumber } from '@/lib/format'
import {
  getAvailableMonths,
  getAvailableYears,
  getCategoryBreakdownPeriod,
  getMemberContributionsPeriod,
  getMonthlySeries,
  getPeriodSummary,
} from '@/lib/queries'
import { PeriodFilter } from './period-filter'
import { PrintButton } from './print-button'
import { PrintDocument, describeRange } from './print-document'
import styles from './laporan.module.css'

export const metadata: Metadata = { title: 'Laporan' }

/** "2026-07" menjadi "2026-06"; dipakai menghitung saldo awal periode. */
function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return month
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

const MONTH_RE = /^\d{4}-\d{2}$/

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ dari?: string; sampai?: string }>
}) {
  const sp = await searchParams
  const from = sp.dari && MONTH_RE.test(sp.dari) ? sp.dari : undefined
  const to = sp.sampai && MONTH_RE.test(sp.sampai) ? sp.sampai : undefined
  const range = { from, to }

  const [months, years, summary, series, breakdown, members, opening] = await Promise.all([
    getAvailableMonths(),
    getAvailableYears(),
    getPeriodSummary(range),
    getMonthlySeries(from ? `${from}-01` : undefined, to ? `${to}-01` : undefined),
    getCategoryBreakdownPeriod(range),
    getMemberContributionsPeriod(range),
    // Saldo sebelum periode dimulai. Tanpa batas awal tidak ada periode
    // sebelumnya, jadi saldo awalnya nol.
    from
      ? getPeriodSummary({ to: previousMonth(from) })
      : Promise.resolve({ total_income: '0', total_expense: '0', balance: '0', tx_count: 0 }),
  ])

  const openingBalance = Number(opening.balance)
  const closingBalance = openingBalance + Number(summary.balance)

  const paid = members.filter((m) => m.tx_count > 0)
  const unpaid = members.filter((m) => m.tx_count === 0)

  const monthly = series.map((m, i) => ({
    month: m.month,
    income: Number(m.income),
    expense: Number(m.expense),
    running:
      openingBalance +
      series.slice(0, i + 1).reduce((sum, x) => sum + Number(x.income) - Number(x.expense), 0),
  }))

  return (
    <>
      {/* Dokumen kertas: tersembunyi di layar, dan satu-satunya yang tercetak. */}
      <PrintDocument
        range={range}
        opening={opening}
        summary={summary}
        series={series}
        breakdown={breakdown}
        members={members}
      />

      <div className="page screen-only">
        <div className="page-head">
          <div>
            <h1>Laporan keuangan</h1>
            <p className="text-caption">
              {describeRange(range)} · {formatNumber(summary.tx_count)} transaksi
            </p>
          </div>
          <PrintButton />
        </div>

        <section className="card">
          <PeriodFilter months={months} years={years} current={range} />
        </section>

        <div className="stat-grid">
          <StatCard
            label="Saldo akhir periode"
            value={formatIDR(closingBalance)}
            hint={from ? `Saldo awal ${formatIDR(openingBalance)}` : 'Sejak catatan pertama'}
            icon={Wallet}
            tone="tone-brand"
          />
          <StatCard
            label="Pemasukan"
            value={formatIDR(summary.total_income)}
            icon={ArrowDownLeft}
            tone="tone-in"
          />
          <StatCard
            label="Pengeluaran"
            value={formatIDR(summary.total_expense)}
            hint={Number(summary.total_expense) === 0 ? 'Belum ada pengeluaran' : undefined}
            icon={ArrowUpRight}
            tone="tone-out"
          />
          <StatCard
            label="Jumlah transaksi"
            value={formatNumber(summary.tx_count)}
            hint={`${formatNumber(paid.length)} anggota menyetor`}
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
                          {m.expense === 0 ? (
                            <span className="text-muted">—</span>
                          ) : (
                            formatIDR(m.expense)
                          )}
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
                      <td data-label="Selisih" className="cell-num">
                        {formatIDR(summary.balance)}
                      </td>
                      <td data-label="Saldo akhir" className="cell-num">
                        {formatIDR(closingBalance)}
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
              <h2>Sudah menyetor</h2>
              <span className="badge tone-in">{formatNumber(paid.length)} orang</span>
            </div>

            {paid.length === 0 ? (
              <EmptyState compact title="Belum ada setoran pada periode ini" />
            ) : (
              <div className="table-wrap as-cards">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Anggota</th>
                      <th>Bulan dibayar</th>
                      <th className="cell-num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paid.map((m) => (
                      <tr key={m.member_id}>
                        <td className="cell-strong">
                          <span className={styles.person}>
                            <MemberAvatar seed={m.member_code} name={m.member_name} size={30} />
                            <span className={styles.personText}>
                              <span>{m.member_name}</span>
                              <span className="text-caption">{m.member_code}</span>
                            </span>
                          </span>
                        </td>
                        <td data-label="Bulan dibayar">
                          {m.months_paid.map((x) => formatMonth(`${x}-01`)).join(', ')}
                        </td>
                        <td data-label="Total" className="cell-num amount-in">
                          {formatIDR(m.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <section className="card">
          <div className="card-header">
            <h2>Belum menyetor</h2>
            <span className="badge tone-warn">{formatNumber(unpaid.length)} orang</span>
          </div>

          {unpaid.length === 0 ? (
            <EmptyState compact title="Seluruh anggota sudah menyetor pada periode ini" />
          ) : (
            <div className="table-wrap as-cards">
              <table className="table">
                <thead>
                  <tr>
                    <th>Anggota</th>
                    <th>Jabatan</th>
                    <th>Status</th>
                    <th>Setoran terakhir</th>
                  </tr>
                </thead>
                <tbody>
                  {unpaid.map((m) => (
                    <tr key={m.member_id}>
                      <td className="cell-strong">
                        <span className={styles.person}>
                          <MemberAvatar seed={m.member_code} name={m.member_name} size={30} />
                          <span className={styles.personText}>
                            <span>{m.member_name}</span>
                            <span className="text-caption">{m.member_code}</span>
                          </span>
                        </span>
                      </td>
                      <td data-label="Jabatan">{m.position_name}</td>
                      <td data-label="Status">
                        <span
                          className={`badge ${m.status === 'Aktif' ? 'tone-in' : 'tone-neutral'}`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td data-label="Setoran terakhir">
                        {m.last_paid ? (
                          formatDate(m.last_paid)
                        ) : (
                          <span className="text-muted">Belum pernah</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-caption">
          Butuh rincian per transaksi? Buka <Link href="/transaksi">halaman Transaksi</Link> dan
          gunakan saringan periode.
        </p>
      </div>
    </>
  )
}
