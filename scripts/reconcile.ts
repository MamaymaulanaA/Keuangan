/**
 * Rekonsiliasi workbook lama terhadap Supabase.
 *
 * Angka dibandingkan dari tiga arah supaya kesalahan tidak bisa saling
 * menutupi:
 *   1. hasil penjumlahan langsung dari sel Excel,
 *   2. hasil penjumlahan baris mentah yang dibaca kembali dari Supabase,
 *   3. hasil RPC finance_summary yang dipakai dashboard.
 * Ketiganya harus sama persis. Bila dashboard suatu saat menampilkan angka
 * yang salah, pemeriksaan ketiga inilah yang menangkapnya.
 *
 * Seluruh penjumlahan memakai BigInt dalam satuan sen — tidak ada satu pun
 * operasi floating point pada nominal.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { requireEnv } from './lib/env'
import { readWorkbook, toCents, sumCents, formatCents, type RawTransaction } from './lib/excel'

const db = createClient(
  requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } },
)

type Check = { label: string; excel: string; supabase: string; ok: boolean }

const checks: Check[] = []
const notes: string[] = []

function compare(label: string, excel: string | number, supabase: string | number) {
  checks.push({
    label,
    excel: String(excel),
    supabase: String(supabase),
    ok: String(excel) === String(supabase),
  })
}

async function main() {
  const book = await readWorkbook(requireEnv('EXCEL_PATH'))

  /* ---------------------------------------------------------------- */
  /* Sisi Excel                                                        */
  /* ---------------------------------------------------------------- */
  const xlIncomeCents = sumCents(book.incomes.map((t) => t.amount))
  const xlExpenseCents = sumCents(book.expenses.map((t) => t.amount))
  const xlBalanceCents = xlIncomeCents - xlExpenseCents

  /* ---------------------------------------------------------------- */
  /* Sisi Supabase                                                     */
  /* ---------------------------------------------------------------- */
  const members = await db.from('members').select('id, code, full_name, phone, status, joined_on')
  if (members.error) throw new Error(`Membaca members: ${members.error.message}`)

  // amount dibaca sebagai string supaya nilainya tidak pernah melewati
  // Number. PostgREST mengirim numeric sebagai string JSON secara bawaan.
  const tx = await db
    .from('transactions')
    .select('code, type, occurred_on, period_month, amount, note, member_id, category_id, archived_at')
  if (tx.error) throw new Error(`Membaca transactions: ${tx.error.message}`)

  const rows = tx.data ?? []
  const live = rows.filter((r) => r.archived_at === null)
  const dbIncome = live.filter((r) => r.type === 'pemasukan')
  const dbExpense = live.filter((r) => r.type === 'pengeluaran')

  const dbIncomeCents = sumCents(dbIncome.map((r) => String(r.amount)))
  const dbExpenseCents = sumCents(dbExpense.map((r) => String(r.amount)))
  const dbBalanceCents = dbIncomeCents - dbExpenseCents

  const summary = await db.rpc('finance_summary', { p_from: null, p_to: null })
  if (summary.error) throw new Error(`RPC finance_summary: ${summary.error.message}`)
  const rpc = Array.isArray(summary.data) ? summary.data[0] : summary.data
  const rpcIncomeCents = toCents(String(rpc?.total_income ?? '0'))
  const rpcExpenseCents = toCents(String(rpc?.total_expense ?? '0'))
  const rpcBalanceCents = toCents(String(rpc?.balance ?? '0'))

  /* ---------------------------------------------------------------- */
  /* Perbandingan                                                      */
  /* ---------------------------------------------------------------- */
  compare('Jumlah anggota', book.members.length, members.data?.length ?? 0)
  compare('Jumlah transaksi pemasukan', book.incomes.length, dbIncome.length)
  compare('Jumlah transaksi pengeluaran', book.expenses.length, dbExpense.length)
  compare(
    'Jumlah transaksi total',
    book.incomes.length + book.expenses.length,
    live.length,
  )
  compare('Total pemasukan', formatCents(xlIncomeCents), formatCents(dbIncomeCents))
  compare('Total pengeluaran', formatCents(xlExpenseCents), formatCents(dbExpenseCents))
  compare('Saldo kas', formatCents(xlBalanceCents), formatCents(dbBalanceCents))

  compare('Total pemasukan (RPC dashboard)', formatCents(xlIncomeCents), formatCents(rpcIncomeCents))
  compare('Total pengeluaran (RPC dashboard)', formatCents(xlExpenseCents), formatCents(rpcExpenseCents))
  compare('Saldo kas (RPC dashboard)', formatCents(xlBalanceCents), formatCents(rpcBalanceCents))

  /* Kode yang hilang atau berlebih -------------------------------- */
  const xlAll: RawTransaction[] = [...book.incomes, ...book.expenses]
  const xlCodes = new Set(xlAll.map((t) => t.code))
  const dbCodes = new Set(rows.map((r) => r.code as string))

  const missing = [...xlCodes].filter((c) => !dbCodes.has(c))
  const extra = [...dbCodes].filter((c) => !xlCodes.has(c))
  compare('Kode transaksi yang belum masuk', 0, missing.length)
  compare('Kode transaksi di luar Excel', 0, extra.length)
  if (missing.length > 0) notes.push(`Belum masuk: ${missing.join(', ')}`)
  if (extra.length > 0) {
    notes.push(
      `Ada di Supabase tetapi tidak di Excel (wajar bila sudah ada input lewat aplikasi): ${extra.join(', ')}`,
    )
  }

  /* Duplikat ------------------------------------------------------- */
  const seen = new Map<string, number>()
  for (const t of xlAll) seen.set(t.code, (seen.get(t.code) ?? 0) + 1)
  const dupCodes = [...seen.entries()].filter(([, n]) => n > 1)
  compare('Kode ganda di Excel', 0, dupCodes.length)
  compare('Kode ganda di Supabase', 0, rows.length - dbCodes.size)

  /* Perbandingan per periode --------------------------------------- */
  const xlByPeriod = new Map<string, bigint>()
  for (const t of xlAll) {
    const sign = book.incomes.includes(t) ? 1n : -1n
    xlByPeriod.set(t.periodMonth, (xlByPeriod.get(t.periodMonth) ?? 0n) + sign * toCents(t.amount))
  }
  const dbByPeriod = new Map<string, bigint>()
  for (const r of live) {
    const month = String(r.period_month)
    const sign = r.type === 'pemasukan' ? 1n : -1n
    dbByPeriod.set(month, (dbByPeriod.get(month) ?? 0n) + sign * toCents(String(r.amount)))
  }
  const periods = [...new Set([...xlByPeriod.keys(), ...dbByPeriod.keys()])].sort()
  for (const p of periods) {
    compare(
      `Periode ${p}`,
      formatCents(xlByPeriod.get(p) ?? 0n),
      formatCents(dbByPeriod.get(p) ?? 0n),
    )
  }

  /* Perbandingan baris demi baris ---------------------------------- */
  const dbByCode = new Map(rows.map((r) => [r.code as string, r]))
  const fieldMismatch: string[] = []
  for (const t of xlAll) {
    const r = dbByCode.get(t.code)
    if (!r) continue
    if (String(r.occurred_on) !== t.occurredOn) {
      fieldMismatch.push(`${t.code}: tanggal ${t.occurredOn} vs ${r.occurred_on}`)
    }
    if (String(r.period_month) !== t.periodMonth) {
      fieldMismatch.push(`${t.code}: periode ${t.periodMonth} vs ${r.period_month}`)
    }
    if (toCents(String(r.amount)) !== toCents(t.amount)) {
      fieldMismatch.push(`${t.code}: nominal ${t.amount} vs ${r.amount}`)
    }
    if ((r.note ?? null) !== t.note) {
      fieldMismatch.push(`${t.code}: keterangan "${t.note}" vs "${r.note}"`)
    }
  }
  compare('Selisih nilai per baris', 0, fieldMismatch.length)
  for (const m of fieldMismatch.slice(0, 20)) notes.push(m)

  /* Data kosong yang penting ---------------------------------------- */
  const emptyPhone = book.members.filter((m) => m.phone === null).length
  const emptyNote = xlAll.filter((t) => t.note === null).length
  notes.push(`Anggota tanpa No_HP di Excel: ${emptyPhone} dari ${book.members.length}`)
  notes.push(`Transaksi tanpa Keterangan di Excel: ${emptyNote} dari ${xlAll.length}`)

  /* Kejanggalan di sumber ------------------------------------------- */
  const oddPeriod = book.incomes.filter((t) => {
    const noteMonth = (t.note ?? '').toLowerCase()
    const monthNames = [
      'januari', 'februari', 'maret', 'april', 'mei', 'juni',
      'juli', 'agustus', 'september', 'oktober', 'november', 'desember',
    ]
    const idx = monthNames.findIndex((m) => noteMonth.includes(m))
    if (idx === -1) return false
    return Number(t.periodMonth.slice(5, 7)) !== idx + 1
  })
  if (oddPeriod.length > 0) {
    notes.push(
      'Kolom Periode tidak sejalan dengan Keterangan pada baris berikut ' +
        '(disalin apa adanya dari sumber, tidak diperbaiki otomatis): ' +
        oddPeriod.map((t) => `${t.code} (periode ${t.periodMonth}, keterangan "${t.note}")`).join('; '),
    )
  }

  /* ---------------------------------------------------------------- */
  /* Laporan                                                           */
  /* ---------------------------------------------------------------- */
  const failed = checks.filter((c) => !c.ok)
  const width = Math.max(...checks.map((c) => c.label.length))

  console.log('\nREKONSILIASI EXCEL  ->  SUPABASE\n')
  for (const c of checks) {
    const mark = c.ok ? 'OK  ' : 'BEDA'
    console.log(`${mark} ${c.label.padEnd(width)}  ${c.excel.padStart(16)}  |  ${c.supabase}`)
  }

  if (notes.length > 0) {
    console.log('\nCATATAN')
    for (const n of notes) console.log(`  - ${n}`)
  }

  const delta = xlBalanceCents - dbBalanceCents
  console.log(`\nSelisih saldo: ${formatCents(delta)}`)
  console.log(failed.length === 0 ? 'Seluruh pemeriksaan cocok.' : `${failed.length} pemeriksaan tidak cocok.`)

  const md = [
    '# Rekonsiliasi Excel -> Supabase',
    '',
    `Dijalankan: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
    '',
    '| Pemeriksaan | Excel | Supabase | Hasil |',
    '| --- | ---: | ---: | :---: |',
    ...checks.map((c) => `| ${c.label} | ${c.excel} | ${c.supabase} | ${c.ok ? 'cocok' : 'BEDA'} |`),
    '',
    `**Selisih saldo: ${formatCents(delta)}**`,
    '',
    '## Catatan',
    '',
    ...notes.map((n) => `- ${n}`),
    '',
  ].join('\n')

  mkdirSync(resolve(process.cwd(), 'reports'), { recursive: true })
  writeFileSync(resolve(process.cwd(), 'reports/reconciliation.md'), md, 'utf8')
  console.log('\nLaporan ditulis ke reports/reconciliation.md')

  if (failed.length > 0) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
