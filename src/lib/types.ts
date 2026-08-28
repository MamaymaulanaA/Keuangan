/**
 * Bentuk baris yang dikirim Supabase.
 *
 * Kolom numeric sengaja bertipe string: PostgREST mengirim numeric sebagai
 * string JSON agar presisinya utuh, dan menuliskannya sebagai number di sini
 * akan mengundang penjumlahan floating point yang justru ingin dihindari.
 */
export type TxType = 'pemasukan' | 'pengeluaran'
export type MemberStatus = 'Aktif' | 'Nonaktif'
export type AppRole = 'admin' | 'anggota'

export type Profile = {
  id: string
  username: string
  full_name: string
  role: AppRole
}

export type Position = {
  id: number
  name: string
  sort_order: number
}

export type Member = {
  id: string
  code: string
  full_name: string
  phone: string | null
  position_id: number
  status: MemberStatus
  joined_on: string
  positions?: Pick<Position, 'id' | 'name'> | null
}

export type Category = {
  id: string
  name: string
  type: TxType
  is_active: boolean
}

export type Transaction = {
  id: string
  code: string
  type: TxType
  occurred_on: string
  period_month: string
  member_id: string | null
  category_id: string
  note: string | null
  amount: string
  recorded_by_name: string
  archived_at: string | null
  created_at: string
  members?: Pick<Member, 'id' | 'code' | 'full_name'> | null
  categories?: Pick<Category, 'id' | 'name' | 'type'> | null
}

export type FinanceSummary = {
  total_income: string
  total_expense: string
  balance: string
  tx_count: number
}

export type MonthlyPoint = {
  month: string
  income: string
  expense: string
}

export type CategoryBreakdown = {
  category_id: string
  category_name: string
  category_type: TxType
  total: string
  tx_count: number
}

export type MemberContribution = {
  member_id: string
  member_code: string
  member_name: string
  status: MemberStatus
  total: string
  tx_count: number
  last_paid: string | null
}

/** Rekap iuran anggota untuk sebuah rentang periode, dipakai laporan. */
export type MemberContributionPeriod = {
  member_id: string
  member_code: string
  member_name: string
  position_name: string
  status: MemberStatus
  total: string
  tx_count: number
  months_paid: string[]
  last_paid: string | null
}

export type AuditLog = {
  id: number
  actor_id: string | null
  actor_name: string
  action: string
  entity: string
  entity_id: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created_at: string
}
