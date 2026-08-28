/**
 * Membaca workbook lama dan meringkasnya, tanpa menyentuh database sama sekali.
 *
 * Gunanya dua: memastikan berkas dan EXCEL_PATH sudah benar sebelum import
 * dijalankan, dan memperlihatkan angka acuan yang nanti harus dicocokkan oleh
 * rekonsiliasi.
 */
import { requireEnv } from './lib/env'
import { formatCents, readWorkbook, sumCents } from './lib/excel'

async function main() {
  const path = requireEnv('EXCEL_PATH')
  const book = await readWorkbook(path)

  const incomeCents = sumCents(book.incomes.map((t) => t.amount))
  const expenseCents = sumCents(book.expenses.map((t) => t.amount))

  console.log(`Berkas          : ${path}\n`)
  console.log(`Akun            : ${book.users.length}`)
  console.log(`Anggota         : ${book.members.length}`)
  console.log(`Pemasukan       : ${book.incomes.length} baris`)
  console.log(`Pengeluaran     : ${book.expenses.length} baris`)
  console.log(`Total pemasukan : ${formatCents(incomeCents)}`)
  console.log(`Total pengeluaran: ${formatCents(expenseCents)}`)
  console.log(`Saldo kas       : ${formatCents(incomeCents - expenseCents)}`)

  const perPeriod = new Map<string, bigint>()
  for (const t of book.incomes) {
    const key = t.periodMonth.slice(0, 7)
    perPeriod.set(key, (perPeriod.get(key) ?? 0n) + sumCents([t.amount]))
  }
  console.log('\nPemasukan per periode')
  for (const key of [...perPeriod.keys()].sort()) {
    console.log(`  ${key}  ${formatCents(perPeriod.get(key)!)}`)
  }

  const names = new Set(book.members.map((m) => m.fullName.toLowerCase()))
  const orphans = [
    ...new Set(
      book.incomes
        .filter((t) => !names.has((t.memberName ?? '').toLowerCase()))
        .map((t) => t.memberName),
    ),
  ]
  const codes = book.incomes.map((t) => t.code).concat(book.expenses.map((t) => t.code))
  const duplicates = codes.filter((c, i) => codes.indexOf(c) !== i)

  console.log('\nPemeriksaan')
  console.log(`  Nama anggota tanpa padanan : ${orphans.length}${orphans.length ? ` (${orphans.join(', ')})` : ''}`)
  console.log(`  Kode transaksi ganda       : ${duplicates.length}`)
  console.log(`  Anggota tanpa No_HP        : ${book.members.filter((m) => !m.phone).length}`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
