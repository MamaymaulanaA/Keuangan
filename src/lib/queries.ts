import 'server-only'

import { createClient } from '@/lib/supabase/server'
import type {
  AuditLog,
  Category,
  CategoryBreakdown,
  FinanceSummary,
  Member,
  MemberContribution,
  MemberContributionPeriod,
  MemberStatus,
  MonthlyPoint,
  Position,
  Transaction,
  TxType,
} from '@/lib/types'

/**
 * Seluruh pembacaan data.
 *
 * Memakai sesi pengguna, bukan service role, sehingga Row Level Security ikut
 * berlaku pada setiap query di berkas ini. Angka ringkasan diambil dari RPC
 * agar penjumlahannya dikerjakan Postgres — bukan dijumlahkan ulang di sini.
 */

function fail(context: string, message: string): never {
  throw new Error(`${context}: ${message}`)
}

export async function getSummary(from?: string, to?: string): Promise<FinanceSummary> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('finance_summary', {
    p_from: from ?? null,
    p_to: to ?? null,
  })
  if (error) fail('Ringkasan keuangan', error.message)

  const row = (Array.isArray(data) ? data[0] : data) as FinanceSummary | undefined
  return row ?? { total_income: '0', total_expense: '0', balance: '0', tx_count: 0 }
}

export async function getMonthlySeries(from?: string, to?: string): Promise<MonthlyPoint[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('monthly_series', {
    p_from: from ?? null,
    p_to: to ?? null,
  })
  if (error) fail('Grafik bulanan', error.message)
  return (data ?? []) as MonthlyPoint[]
}

export async function getCategoryBreakdown(from?: string, to?: string): Promise<CategoryBreakdown[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('category_breakdown', {
    p_from: from ?? null,
    p_to: to ?? null,
  })
  if (error) fail('Rekap kategori', error.message)
  return (data ?? []) as CategoryBreakdown[]
}

export async function getMemberContributions(
  from?: string,
  to?: string,
): Promise<MemberContribution[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('member_contributions', {
    p_from: from ?? null,
    p_to: to ?? null,
  })
  if (error) fail('Rekap anggota', error.message)
  return (data ?? []) as MemberContribution[]
}

/* -------------------------------------------------------------------------
 * Agregasi untuk laporan.
 *
 * Menyaring memakai PERIODE (bulan yang dibayar), bukan tanggal setor. Iuran
 * Juli yang dibayar pada 14 Juni adalah iuran Juli; dengan penyaringan tanggal
 * setor ia akan hilang dari laporan Juli dan muncul di Juni.
 * ---------------------------------------------------------------------- */

/** Rentang periode laporan, dalam bentuk bulan (YYYY-MM). */
export type PeriodRange = { from?: string; to?: string }

/** "2026-07" menjadi "2026-07-01"; RPC-nya sendiri membulatkan ke awal bulan. */
function monthParam(month?: string): string | null {
  return month && /^\d{4}-\d{2}$/.test(month) ? `${month}-01` : null
}

export async function getPeriodSummary(range: PeriodRange = {}): Promise<FinanceSummary> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('finance_summary_period', {
    p_from: monthParam(range.from),
    p_to: monthParam(range.to),
  })
  if (error) fail('Ringkasan periode', error.message)
  const row = (Array.isArray(data) ? data[0] : data) as FinanceSummary | undefined
  return row ?? { total_income: '0', total_expense: '0', balance: '0', tx_count: 0 }
}

export async function getCategoryBreakdownPeriod(
  range: PeriodRange = {},
): Promise<CategoryBreakdown[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('category_breakdown_period', {
    p_from: monthParam(range.from),
    p_to: monthParam(range.to),
  })
  if (error) fail('Rekap kategori', error.message)
  return (data ?? []) as CategoryBreakdown[]
}

export async function getMemberContributionsPeriod(
  range: PeriodRange = {},
): Promise<MemberContributionPeriod[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('member_contributions_period', {
    p_from: monthParam(range.from),
    p_to: monthParam(range.to),
  })
  if (error) fail('Rekap anggota', error.message)
  return (data ?? []) as MemberContributionPeriod[]
}

/** Bulan-bulan yang benar-benar ada isinya, untuk mengisi pilihan periode. */
export async function getAvailableMonths(): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('available_months')
  if (error) fail('Daftar bulan', error.message)
  return ((data ?? []) as { month: string }[]).map((r) => r.month)
}

const TX_SELECT =
  'id, code, type, occurred_on, period_month, member_id, category_id, note, amount, recorded_by_name, archived_at, created_at, members(id, code, full_name), categories(id, name, type)'

export type TransactionFilters = {
  q?: string
  type?: TxType
  categoryId?: string
  memberId?: string
  from?: string
  to?: string
  month?: string
  year?: string
  includeArchived?: boolean
  page?: number
  perPage?: number
}

export async function getTransactions(filters: TransactionFilters = {}): Promise<{
  rows: Transaction[]
  total: number
  page: number
  perPage: number
}> {
  const supabase = await createClient()
  const page = Math.max(1, filters.page ?? 1)
  const perPage = Math.min(100, Math.max(5, filters.perPage ?? 15))

  let query = supabase.from('transactions').select(TX_SELECT, { count: 'exact' })

  if (!filters.includeArchived) query = query.is('archived_at', null)
  if (filters.type) query = query.eq('type', filters.type)
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId)
  if (filters.memberId) query = query.eq('member_id', filters.memberId)
  if (filters.from) query = query.gte('occurred_on', filters.from)
  if (filters.to) query = query.lte('occurred_on', filters.to)

  // Filter bulan/tahun bekerja pada kolom Periode, bukan tanggal setor: iuran
  // bulan Mei yang dibayar pada bulan April tetap terhitung sebagai Mei,
  // persis seperti maksud kolom Periode di sistem lama.
  if (filters.year) {
    const y = filters.year
    if (filters.month) {
      query = query.eq('period_month', `${y}-${filters.month.padStart(2, '0')}-01`)
    } else {
      query = query.gte('period_month', `${y}-01-01`).lte('period_month', `${y}-12-01`)
    }
  }

  // Kata kunci dicocokkan ke kode, keterangan, DAN nama anggota. Nama anggota
  // ada di tabel relasi, yang tidak bisa ikut disaring di dalam or(); karena
  // itu id-nya dicari lebih dulu lalu disisipkan sebagai member_id.in.(...).
  // Menggabungkannya di sini menjaga paginasi tetap benar — menyatukan dua
  // hasil query terpisah di halaman akan membuat jumlah baris per halaman
  // dan angka total saling tidak cocok.
  if (filters.q) {
    const term = filters.q.replace(/[%,().*"]/g, ' ').trim()
    if (term) {
      const conditions = [`code.ilike.%${term}%`, `note.ilike.%${term}%`]
      const memberIds = await findMemberIdsByName(term)
      if (memberIds.length > 0) {
        conditions.push(`member_id.in.(${memberIds.join(',')})`)
      }
      query = query.or(conditions.join(','))
    }
  }

  const { data, error, count } = await query
    .order('occurred_on', { ascending: false })
    .order('code', { ascending: false })
    .range((page - 1) * perPage, page * perPage - 1)

  if (error) fail('Daftar transaksi', error.message)

  return {
    rows: (data ?? []) as unknown as Transaction[],
    total: count ?? 0,
    page,
    perPage,
  }
}

/** Id anggota yang namanya mengandung kata kunci, untuk disisipkan ke or(). */
export async function findMemberIdsByName(term: string): Promise<string[]> {
  const clean = term.replace(/[%,()]/g, ' ').trim()
  if (!clean) return []
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('members')
    .select('id')
    .ilike('full_name', `%${clean}%`)
  if (error) fail('Pencarian anggota', error.message)
  return (data ?? []).map((m) => m.id as string)
}

/**
 * Total dari SELURUH baris yang cocok dengan filter, bukan hanya baris yang
 * muat di halaman yang sedang dibuka. Penjumlahannya dikerjakan Postgres.
 */
export async function getFilteredSummary(filters: TransactionFilters): Promise<FinanceSummary> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('transactions_summary', {
    p_q: filters.q ?? null,
    p_type: filters.type ?? null,
    p_category_id: filters.categoryId ?? null,
    p_member_id: filters.memberId ?? null,
    p_year: filters.year ?? null,
    p_month: filters.month ?? null,
    p_include_archived: filters.includeArchived ?? false,
  })
  if (error) fail('Ringkasan hasil saringan', error.message)

  const row = (Array.isArray(data) ? data[0] : data) as FinanceSummary | undefined
  return row ?? { total_income: '0', total_expense: '0', balance: '0', tx_count: 0 }
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('transactions').select(TX_SELECT).eq('id', id).maybeSingle()
  if (error) fail('Transaksi', error.message)
  return (data as unknown as Transaction | null) ?? null
}

export type MemberFilters = { q?: string; status?: MemberStatus }

export async function getMembers(filters: MemberFilters = {}): Promise<Member[]> {
  const supabase = await createClient()
  let query = supabase
    .from('members')
    .select('id, code, full_name, phone, position_id, status, joined_on, positions(id, name)')

  if (filters.status) query = query.eq('status', filters.status)

  // Pencarian menyentuh nama, kode, dan nomor telepon — tiga hal yang wajar
  // dipakai orang untuk mencari seseorang. Karakter yang punya arti khusus di
  // PostgREST dibuang lebih dulu supaya kata kunci tidak bisa mengubah
  // bentuk filternya.
  if (filters.q) {
    const term = filters.q.replace(/[%,().*"]/g, ' ').trim()
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,code.ilike.%${term}%,phone.ilike.%${term}%`,
      )
    }
  }

  const { data, error } = await query.order('code')
  if (error) fail('Daftar anggota', error.message)
  return (data ?? []) as unknown as Member[]
}

export async function getPositions(): Promise<Position[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('positions')
    .select('id, name, sort_order')
    .order('sort_order')
  if (error) fail('Daftar jabatan', error.message)
  return (data ?? []) as Position[]
}

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, type, is_active')
    .order('type')
    .order('name')
  if (error) fail('Daftar kategori', error.message)
  return (data ?? []) as Category[]
}

/**
 * Tahun-tahun yang benar-benar ada isinya, untuk mengisi dropdown filter.
 * Nilai uniknya dicari Postgres, bukan dengan menarik seluruh baris transaksi
 * lalu menyaringnya di JavaScript.
 */
export async function getAvailableYears(): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('available_years')
  if (error) fail('Daftar tahun', error.message)
  return ((data ?? []) as { year: string }[]).map((r) => r.year)
}

export async function getAuditLogs(page = 1, perPage = 25): Promise<{
  rows: AuditLog[]
  total: number
  page: number
  perPage: number
}> {
  const supabase = await createClient()
  const { data, error, count } = await supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((page - 1) * perPage, page * perPage - 1)
  if (error) fail('Jejak audit', error.message)

  return { rows: (data ?? []) as AuditLog[], total: count ?? 0, page, perPage }
}
