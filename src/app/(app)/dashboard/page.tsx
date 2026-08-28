import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarRange,
  Receipt,
  UserX,
  Wallet,
} from 'lucide-react'

import { MonthlyChart } from '@/components/charts/monthly-chart'
import { BarList } from '@/components/charts/bar-list'
import { EmptyState } from '@/components/ui/empty-state'
import { MemberAvatar } from '@/components/ui/member-avatar'
import { StatCard } from '@/components/ui/stat-card'
import { formatDate, formatIDR, formatMonth, formatNumber } from '@/lib/format'
import {
  getCategoryBreakdown,
  getMemberContributions,
  getMonthlySeries,
  getSummary,
  getTransactions,
} from '@/lib/queries'
import styles from './dashboard.module.css'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  // Seluruh angka di halaman ini berasal dari Supabase. Tidak ada satu pun
  // nilai yang ditulis tetap di berkas ini.
  const [summary, series, breakdown, contributions, recent] = await Promise.all([
    getSummary(),
    getMonthlySeries(),
    getCategoryBreakdown(),
    getMemberContributions(),
    getTransactions({ perPage: 8 }),
  ])

  const first = series[0]
  const last = series[series.length - 1]
  const unpaid = contributions.filter((c) => c.tx_count === 0)

  const incomeCategories = breakdown.filter((b) => b.category_type === 'pemasukan')
  const expenseCategories = breakdown.filter((b) => b.category_type === 'pengeluaran')

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className={styles.periodNote}>
            <CalendarRange size={14} />
            {first && last
              ? `Periode ${formatMonth(first.month)} – ${formatMonth(last.month)}`
              : 'Belum ada periode tercatat'}
          </p>
        </div>
      </div>

      <div className={styles.stats}>
        <StatCard
          label="Saldo kas"
          value={formatIDR(summary.balance)}
          hint="Pemasukan dikurangi pengeluaran"
          icon={Wallet}
          tone="tone-brand"
        />
        <StatCard
          label="Total pemasukan"
          value={formatIDR(summary.total_income)}
          hint={`${formatNumber(incomeCategories.reduce((n, c) => n + c.tx_count, 0))} transaksi`}
          icon={ArrowDownLeft}
          tone="tone-in"
        />
        <StatCard
          label="Total pengeluaran"
          value={formatIDR(summary.total_expense)}
          hint={
            expenseCategories.length === 0
              ? 'Belum ada pengeluaran tercatat'
              : `${formatNumber(expenseCategories.reduce((n, c) => n + c.tx_count, 0))} transaksi`
          }
          icon={ArrowUpRight}
          tone="tone-out"
        />
        <StatCard
          label="Jumlah transaksi"
          value={formatNumber(summary.tx_count)}
          hint={`${formatNumber(contributions.length)} anggota terdaftar`}
          icon={Receipt}
          tone="tone-sky"
        />
      </div>

      <div className={styles.split}>
        <section className="card">
          <div className="card-header">
            <h2>
              <span className="icon-chip tone-sky">
                <BarChart3 size={16} />
              </span>
              Pemasukan & pengeluaran per periode
            </h2>
          </div>
          <div className="card-body">
            <MonthlyChart data={series} />
          </div>
        </section>

        <div className={styles.sideStack}>
          <section className="card">
            <div className="card-header">
              <h3>Rekap kategori</h3>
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
              <h3>
                <span className="icon-chip tone-warn">
                  <UserX size={16} />
                </span>
                Belum pernah setor
              </h3>
              <span className="badge tone-warn">{formatNumber(unpaid.length)}</span>
            </div>

            {unpaid.length === 0 ? (
              <EmptyState compact title="Semua anggota sudah pernah setor" />
            ) : (
              <div className={styles.unpaidList}>
                {unpaid.map((m) => (
                  <div key={m.member_id} className={styles.unpaidItem}>
                    <MemberAvatar seed={m.member_code} name={m.member_name} size={26} />
                    <span className={styles.unpaidName}>{m.member_name}</span>
                    <span className="text-caption">{m.member_code}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <h2>Transaksi terbaru</h2>
          <Link className={styles.linkMore} href="/transaksi">
            Lihat semua
            <ArrowRight size={15} />
          </Link>
        </div>

        {recent.rows.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi"
            description="Transaksi yang dicatat akan muncul di sini."
          />
        ) : (
          <div className={styles.feed}>
            {recent.rows.map((t) => (
              <div key={t.id} className={styles.feedItem}>
                {/* Wajah orangnya, bukan panah arah: arah uang sudah terbaca
                    dari warna dan tanda +/- pada nominal di kanan. */}
                {t.members ? (
                  <MemberAvatar seed={t.members.code} name={t.members.full_name} size={34} />
                ) : (
                  <span className="icon-chip tone-out">
                    <Receipt size={16} />
                  </span>
                )}

                <span className={styles.feedText}>
                  <span className={styles.feedTitle}>
                    {t.members?.full_name ?? t.categories?.name ?? t.code}
                  </span>
                  <span className={styles.feedMeta}>
                    {t.categories?.name}
                    {t.note ? ` · ${t.note}` : ''} · {formatDate(t.occurred_on)}
                  </span>
                </span>

                <span
                  className={`${styles.feedAmount} ${
                    t.type === 'pemasukan' ? 'amount-in' : 'amount-out'
                  }`}
                >
                  {t.type === 'pemasukan' ? '+' : '−'} {formatIDR(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
