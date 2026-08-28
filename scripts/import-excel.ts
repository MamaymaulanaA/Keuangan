/**
 * Memindahkan isi workbook lama ke Supabase.
 *
 * Idempotent: kunci alami dari sumber (positions.name, categories(name,type),
 * members.code, transactions.code) dipakai untuk mencocokkan baris yang sudah
 * ada. Menjalankan perintah ini dua kali menghasilkan tabel yang sama, bukan
 * data ganda.
 *
 * Tidak ada nilai yang dikarang. Bila sebuah nama anggota di sheet Pemasukan
 * tidak ada di sheet Anggota, barisnya dilaporkan sebagai gagal — bukan
 * dibuatkan anggota baru diam-diam.
 */
import { createClient } from '@supabase/supabase-js'
import { requireEnv } from './lib/env'
import { readWorkbook, type RawTransaction } from './lib/excel'

const POSITION_ORDER: Record<string, number> = {
  ketua: 1,
  'wakil ketua': 2,
  sekretaris: 3,
  bendahara: 4,
  anggota: 5,
}

const db = createClient(
  requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } },
)

function fail(context: string, error: { message: string } | null): never | void {
  if (error) throw new Error(`${context}: ${error.message}`)
}

const key = (s: string) => s.toLowerCase()

type TxType = 'pemasukan' | 'pengeluaran'

/** Kunci pencocokan kategori. Tipe dan nama dipisah karakter unit separator
 *  supaya nama yang mengandung spasi atau titik dua tidak pernah bertabrakan. */
const SEP = '\u001f' // unit separator, mustahil muncul di nama kategori
const catKey = (type: TxType, name: string) => `${type}${SEP}${key(name)}`

async function main() {
  const path = requireEnv('EXCEL_PATH')
  console.log(`Membaca ${path}\n`)
  const book = await readWorkbook(path)

  const problems: string[] = []

  /* ---------------------------------------------------------------- */
  /* 1. Jabatan                                                        */
  /* ---------------------------------------------------------------- */
  const positionNames = [...new Set(book.members.map((m) => m.position))]

  const existingPositions = await db.from('positions').select('id, name')
  fail('Membaca positions', existingPositions.error)
  const positionByName = new Map(
    (existingPositions.data ?? []).map((p) => [key(p.name), p.id as number]),
  )

  const newPositions = positionNames.filter((n) => !positionByName.has(key(n)))
  if (newPositions.length > 0) {
    const inserted = await db
      .from('positions')
      .insert(
        newPositions.map((name) => ({
          name,
          sort_order: POSITION_ORDER[key(name)] ?? 100,
        })),
      )
      .select('id, name')
    fail('Menyimpan positions', inserted.error)
    for (const p of inserted.data ?? []) positionByName.set(key(p.name), p.id as number)
  }
  console.log(`Jabatan     : ${positionNames.length} unik, ${newPositions.length} baru`)

  /* ---------------------------------------------------------------- */
  /* 2. Kategori                                                       */
  /* ---------------------------------------------------------------- */
  // Dedupe lewat Map, bukan lewat pemecahan string: nama kategori boleh
  // mengandung pemisah apa pun, dan memecahnya kembali berisiko memotongnya.
  const sourceCategoryMap = new Map<string, { name: string; type: TxType }>()
  for (const t of book.incomes) {
    sourceCategoryMap.set(catKey('pemasukan', t.category), {
      name: t.category,
      type: 'pemasukan',
    })
  }
  for (const t of book.expenses) {
    sourceCategoryMap.set(catKey('pengeluaran', t.category), {
      name: t.category,
      type: 'pengeluaran',
    })
  }
  const sourceCategories = [...sourceCategoryMap.values()]

  const existingCategories = await db.from('categories').select('id, name, type')
  fail('Membaca categories', existingCategories.error)
  const categoryByKey = new Map(
    (existingCategories.data ?? []).map((c) => [catKey(c.type as TxType, c.name), c.id as string]),
  )

  const newCategories = sourceCategories.filter(
    (c) => !categoryByKey.has(catKey(c.type, c.name)),
  )
  if (newCategories.length > 0) {
    const inserted = await db.from('categories').insert(newCategories).select('id, name, type')
    fail('Menyimpan categories', inserted.error)
    for (const c of inserted.data ?? []) {
      categoryByKey.set(catKey(c.type as TxType, c.name), c.id as string)
    }
  }
  console.log(`Kategori    : ${sourceCategories.length} unik, ${newCategories.length} baru`)

  /* ---------------------------------------------------------------- */
  /* 3. Anggota                                                        */
  /* ---------------------------------------------------------------- */
  const existingMembers = await db.from('members').select('*')
  fail('Membaca members', existingMembers.error)
  const memberByCode = new Map((existingMembers.data ?? []).map((m) => [m.code as string, m]))

  let memberInserted = 0
  let memberUpdated = 0

  for (const m of book.members) {
    const positionId = positionByName.get(key(m.position))
    if (!positionId) {
      problems.push(`Anggota baris ${m.rowNumber}: jabatan "${m.position}" tidak terdaftar.`)
      continue
    }

    const row = {
      code: m.code,
      full_name: m.fullName,
      phone: m.phone,
      position_id: positionId,
      status: m.status,
      joined_on: m.joinedOn,
    }

    const current = memberByCode.get(m.code)
    if (!current) {
      const res = await db.from('members').insert(row)
      if (res.error) {
        problems.push(`Anggota ${m.code}: ${res.error.message}`)
        continue
      }
      memberInserted += 1
    } else if (
      current.full_name !== row.full_name ||
      current.phone !== row.phone ||
      current.position_id !== row.position_id ||
      current.status !== row.status ||
      current.joined_on !== row.joined_on
    ) {
      const res = await db.from('members').update(row).eq('code', m.code)
      if (res.error) {
        problems.push(`Anggota ${m.code}: ${res.error.message}`)
        continue
      }
      memberUpdated += 1
    }
  }
  console.log(
    `Anggota     : ${book.members.length} baris, ${memberInserted} baru, ${memberUpdated} diperbarui`,
  )

  /* ---------------------------------------------------------------- */
  /* 4. Transaksi                                                      */
  /* ---------------------------------------------------------------- */
  const refreshedMembers = await db.from('members').select('id, full_name')
  fail('Membaca members', refreshedMembers.error)
  const memberByName = new Map(
    (refreshedMembers.data ?? []).map((m) => [key(m.full_name), m.id as string]),
  )

  const existingTx = await db.from('transactions').select('*')
  fail('Membaca transactions', existingTx.error)
  const txByCode = new Map((existingTx.data ?? []).map((t) => [t.code as string, t]))

  let txInserted = 0
  let txUpdated = 0

  async function importTransactions(rows: RawTransaction[], type: TxType) {
    const sheetName = type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'

    for (const t of rows) {
      const categoryId = categoryByKey.get(catKey(type, t.category))
      if (!categoryId) {
        problems.push(`${sheetName} baris ${t.rowNumber}: kategori "${t.category}" tidak terdaftar.`)
        continue
      }

      let memberId: string | null = null
      if (type === 'pemasukan') {
        memberId = memberByName.get(key(t.memberName ?? '')) ?? null
        if (!memberId) {
          problems.push(
            `${sheetName} baris ${t.rowNumber}: anggota "${t.memberName}" tidak ada di sheet Anggota.`,
          )
          continue
        }
      }

      const row = {
        code: t.code,
        type,
        occurred_on: t.occurredOn,
        period_month: t.periodMonth,
        member_id: memberId,
        category_id: categoryId,
        note: t.note,
        amount: t.amount,
        recorded_by_name: t.recordedBy,
      }

      const current = txByCode.get(t.code)
      if (!current) {
        const res = await db.from('transactions').insert(row)
        if (res.error) {
          problems.push(`${sheetName} ${t.code}: ${res.error.message}`)
          continue
        }
        txInserted += 1
      } else if (
        current.type !== row.type ||
        current.occurred_on !== row.occurred_on ||
        current.period_month !== row.period_month ||
        current.member_id !== row.member_id ||
        current.category_id !== row.category_id ||
        (current.note ?? null) !== row.note ||
        Number(current.amount) !== Number(row.amount) ||
        current.recorded_by_name !== row.recorded_by_name
      ) {
        const res = await db.from('transactions').update(row).eq('code', t.code)
        if (res.error) {
          problems.push(`${sheetName} ${t.code}: ${res.error.message}`)
          continue
        }
        txUpdated += 1
      }
    }
  }

  await importTransactions(book.incomes, 'pemasukan')
  await importTransactions(book.expenses, 'pengeluaran')

  console.log(
    `Transaksi   : ${book.incomes.length + book.expenses.length} baris, ` +
      `${txInserted} baru, ${txUpdated} diperbarui`,
  )

  if (problems.length > 0) {
    console.log(`\n${problems.length} baris tidak terimpor:`)
    for (const p of problems) console.log(`  - ${p}`)
    process.exitCode = 1
    return
  }

  console.log('\nImport selesai tanpa baris gagal. Jalankan `npm run db:reconcile` untuk memeriksa.')
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
