/**
 * Menjalankan seluruh berkas di supabase/migrations secara berurutan.
 *
 * Setiap berkas dijalankan di dalam satu transaksi: bila ada satu pernyataan
 * yang gagal, tidak ada bagian dari berkas itu yang tersisa setengah jadi.
 * Berkas yang sudah pernah dijalankan dicatat di tabel schema_migrations
 * beserta checksum-nya, jadi perintah ini aman diulang.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { Client } from 'pg'
import { requireEnv } from './lib/env'

const MIGRATIONS_DIR = resolve(process.cwd(), 'supabase/migrations')

async function main() {
  const client = new Client({
    connectionString: requireEnv('SUPABASE_DB_URL'),
    ssl: { rejectUnauthorized: false },
  })

  await client.connect()

  // Koneksi SELALU ditutup, termasuk saat sebuah migration gagal. Tanpa ini,
  // soketnya tetap terbuka sehingga proses tidak pernah keluar — dan karena
  // output yang diarahkan ke berkas baru ter-flush saat proses berakhir,
  // pesan errornya tidak pernah terlihat sama sekali. Yang tampak hanyalah
  // perintah yang menggantung tanpa keterangan apa pun.
  try {
    await applyAll(client)
  } finally {
    await client.end()
  }
}

async function applyAll(client: Client) {

  await client.query(`
    create table if not exists public.schema_migrations (
      name       text primary key,
      checksum   text not null,
      applied_at timestamptz not null default now()
    )
  `)

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  const { rows: applied } = await client.query<{ name: string; checksum: string }>(
    'select name, checksum from public.schema_migrations',
  )
  const appliedMap = new Map(applied.map((r) => [r.name, r.checksum]))

  for (const file of files) {
    const sql = readFileSync(resolve(MIGRATIONS_DIR, file), 'utf8')
    const checksum = createHash('sha256').update(sql).digest('hex').slice(0, 16)
    const previous = appliedMap.get(file)

    if (previous === checksum) {
      console.log(`  = ${file} (sudah diterapkan)`)
      continue
    }

    if (previous && previous !== checksum) {
      // Migration sudah dipakai tetapi isinya berubah. Karena seluruh berkas
      // ditulis idempotent (create if not exists / create or replace),
      // menjalankannya ulang aman dan justru yang diinginkan.
      console.log(`  ~ ${file} (isi berubah, dijalankan ulang)`)
    } else {
      console.log(`  + ${file}`)
    }

    try {
      await client.query('begin')
      await client.query(sql)
      await client.query(
        `insert into public.schema_migrations (name, checksum) values ($1, $2)
         on conflict (name) do update set checksum = excluded.checksum, applied_at = now()`,
        [file, checksum],
      )
      await client.query('commit')
    } catch (error) {
      await client.query('rollback')
      console.error(`\nGagal pada ${file}:`)
      throw error
    }
  }

  await client.end()
  console.log(`\nSelesai. ${files.length} berkas migration diperiksa.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
