import type { Metadata } from 'next'
import { ArrowDownLeft, ArrowUpRight, Receipt, Wallet } from 'lucide-react'
import { Pagination } from '@/components/ui/pagination'
import { StatCard } from '@/components/ui/stat-card'
import { formatIDR, formatNumber } from '@/lib/format'
import { getCurrentProfile } from '@/lib/session'
import {
  getAvailableYears,
  getCategories,
  getFilteredSummary,
  getMembers,
  getTransactions,
  type TransactionFilters,
} from '@/lib/queries'
import type { TxType } from '@/lib/types'
import { AddTransactionButton } from './add-transaction-button'
import { TransactionFilters as FilterBar } from './filters'
import { TransactionTable } from './transaction-table'

export const metadata: Metadata = { title: 'Transaksi' }

type Search = {
  q?: string
  type?: string
  kategori?: string
  anggota?: string
  month?: string
  year?: string
  arsip?: string
  page?: string
}

export default async function TransaksiPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  const sp = await searchParams

  const type: TxType | undefined =
    sp.type === 'pemasukan' || sp.type === 'pengeluaran' ? sp.type : undefined

  const filters: TransactionFilters = {
    q: sp.q?.trim() || undefined,
    type,
    categoryId: sp.kategori || undefined,
    memberId: sp.anggota || undefined,
    month: sp.month || undefined,
    year: sp.year || undefined,
    includeArchived: sp.arsip === '1',
    page: Number(sp.page) || 1,
    perPage: 15,
  }

  // Profil ikut diminta bersamaan, bukan ditunggu lebih dulu: ia tidak
  // dibutuhkan untuk menyusun query mana pun, jadi menunggunya hanya menambah
  // satu perjalanan berurutan sebelum data mulai diambil.
  //
  // Halaman ini terbuka untuk umum, jadi profilnya boleh kosong. Yang
  // membedakan hanya canEdit — komponen, query, dan angkanya sama persis.
  const [profile, result, summary, categories, years] = await Promise.all([
    getCurrentProfile(),
    getTransactions(filters),
    getFilteredSummary(filters),
    getCategories(),
    getAvailableYears(),
  ])

  const canEdit = profile?.role === 'admin'

  // Daftar anggota hanya dipakai form tambah dan ubah. Pengunjung publik tidak
  // punya keduanya, dan tabel members menyimpan nomor telepon yang memang
  // tertutup untuknya — jadi ia tidak diminta sama sekali.
  const members = canEdit ? await getMembers() : []

  const filtered = Boolean(
    filters.q || filters.type || filters.categoryId || filters.month || filters.year,
  )

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Transaksi</h1>
          <p className="text-caption">
            {formatNumber(result.total)} catatan
            {filters.includeArchived ? ' termasuk arsip' : ''}
            {filtered ? ' sesuai saringan' : ''}
          </p>
        </div>

        {canEdit ? <AddTransactionButton members={members} categories={categories} /> : null}
      </div>

      {/* Angka-angka ini mengikuti seluruh hasil saringan, bukan hanya baris
          yang muat di halaman yang sedang dibuka — dihitung Postgres lewat RPC.
          Bentuknya dibuat sama persis dengan kartu di Dashboard. */}
      <div className="stat-grid">
        <StatCard
          label="Pemasukan"
          value={formatIDR(summary.total_income)}
          icon={ArrowDownLeft}
          tone="tone-in"
        />
        <StatCard
          label="Pengeluaran"
          value={formatIDR(summary.total_expense)}
          icon={ArrowUpRight}
          tone="tone-out"
        />
        <StatCard
          label="Selisih"
          value={formatIDR(summary.balance)}
          icon={Wallet}
          tone="tone-brand"
        />
        <StatCard
          label="Jumlah transaksi"
          value={formatNumber(summary.tx_count)}
          hint={filtered ? 'sesuai saringan' : 'seluruh catatan'}
          icon={Receipt}
          tone="tone-sky"
        />
      </div>

      <section className="card">
        <FilterBar
          categories={categories}
          years={years}
          current={{
            q: sp.q,
            type: sp.type,
            categoryId: sp.kategori,
            month: sp.month,
            year: sp.year,
            archived: sp.arsip,
          }}
        />

        <TransactionTable
          rows={result.rows}
          members={members}
          categories={categories}
          canEdit={canEdit}
        />

        <Pagination
          page={result.page}
          perPage={result.perPage}
          total={result.total}
          basePath="/transaksi"
          params={{
            q: sp.q,
            type: sp.type,
            kategori: sp.kategori,
            month: sp.month,
            year: sp.year,
            arsip: sp.arsip,
          }}
        />
      </section>
    </div>
  )
}
