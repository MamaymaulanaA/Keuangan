/**
 * Membuat akun login dari sheet "Users".
 *
 * Password di workbook lama tersimpan sebagai teks polos. Nilai itu dipakai
 * sekali di sini untuk membuat akun di Supabase Auth, yang menyimpannya
 * sebagai hash bcrypt — setelah itu password polosnya tidak ada lagi di mana
 * pun, termasuk di tabel aplikasi.
 *
 * Supabase Auth memerlukan alamat email, sedangkan sistem lama memakai
 * username. Username dipetakan ke alamat internal <username>@AUTH_EMAIL_DOMAIN
 * dan tetap disimpan di profiles.username, sehingga halaman login tetap
 * menerima username seperti sistem sebelumnya.
 *
 * Idempotent: akun yang sudah ada tidak dibuat ulang, profilnya disamakan.
 */
import { createClient } from '@supabase/supabase-js'
import { requireEnv } from './lib/env'
import { readWorkbook } from './lib/excel'
import { emailFor } from '../src/lib/auth-email'

const db = createClient(
  requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } },
)

function mapRole(role: string): 'admin' | 'anggota' {
  const r = role.trim().toLowerCase()
  if (r === 'admin' || r === 'administrator') return 'admin'
  return 'anggota'
}

async function main() {
  const book = await readWorkbook(requireEnv('EXCEL_PATH'))

  const existing = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (existing.error) throw new Error(`Membaca auth.users: ${existing.error.message}`)
  const byEmail = new Map(
    existing.data.users.map((u) => [(u.email ?? '').toLowerCase(), u.id]),
  )

  for (const u of book.users) {
    const email = emailFor(u.username)
    const role = mapRole(u.role)
    let id = byEmail.get(email)

    if (!id) {
      const created = await db.auth.admin.createUser({
        email,
        password: u.password,
        email_confirm: true,
        user_metadata: { username: u.username, full_name: u.fullName },
      })
      if (created.error) throw new Error(`Membuat akun ${u.username}: ${created.error.message}`)
      id = created.data.user.id
      console.log(`  + ${u.username} (${role})`)
    } else {
      console.log(`  = ${u.username} (${role}) sudah ada`)
    }

    const profile = await db
      .from('profiles')
      .upsert(
        { id, username: u.username, full_name: u.fullName, role },
        { onConflict: 'id' },
      )
    if (profile.error) throw new Error(`Menyimpan profil ${u.username}: ${profile.error.message}`)
  }

  console.log(
    `\n${book.users.length} akun siap. Login memakai username dari sistem lama.` +
      '\nPassword masih sama dengan workbook lama — segera ganti lewat Supabase Auth.',
  )
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
