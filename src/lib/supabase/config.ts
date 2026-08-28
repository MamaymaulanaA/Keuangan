/**
 * Konfigurasi Supabase yang boleh dibaca browser.
 *
 * Dibaca sebagai properti literal `process.env.NEXT_PUBLIC_...`, bukan lewat
 * variabel indeks, karena Next.js menanam nilainya saat build dengan cara
 * mencocokkan teks — `process.env[nama]` tidak ikut tertanam dan selalu
 * undefined di browser.
 */
const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const rawKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

/**
 * Tanda kutip dan spasi ikut tersalin saat nilai ditempel ke dashboard.
 * Membersihkannya di sini jauh lebih murah daripada menelusuri kenapa
 * seluruh halaman membalas 500 karena URL-nya berakhiran newline.
 */
function clean(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim().replace(/^["']|["']$/g, '')
  return trimmed === '' ? undefined : trimmed
}

const url = clean(rawUrl)
const key = clean(rawKey)

export type EnvProblem = { name: string; problem: string }

/**
 * Memeriksa konfigurasi tanpa melempar, supaya pemanggil bisa memilih sendiri
 * cara menyampaikan kegagalan — proxy membalas 503 yang bisa dibaca, bukan
 * melempar dan menghasilkan 500 tanpa keterangan apa pun.
 */
export function supabaseEnvProblems(): EnvProblem[] {
  const problems: EnvProblem[] = []

  if (!url) {
    problems.push({ name: 'NEXT_PUBLIC_SUPABASE_URL', problem: 'kosong' })
  } else if (!/^https:\/\/[^\s/]+\.supabase\.co\/?$/.test(url)) {
    problems.push({
      name: 'NEXT_PUBLIC_SUPABASE_URL',
      problem: 'bukan URL project Supabase (harus https://xxxx.supabase.co, tanpa path)',
    })
  }

  if (!key) {
    problems.push({ name: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', problem: 'kosong' })
  } else if (!/^(sb_publishable_|eyJ)/.test(key)) {
    problems.push({
      name: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
      problem: 'bukan publishable key (harus diawali sb_publishable_ atau eyJ)',
    })
  }

  return problems
}

export function describeEnvProblems(problems: EnvProblem[]): string {
  return (
    `Konfigurasi Supabase belum benar:\n` +
    problems.map((p) => `  - ${p.name}: ${p.problem}`).join('\n') +
    '\n\nIsi di Vercel > Settings > Environment Variables dengan environment ' +
    'Production tercentang, lalu Redeploy.\n' +
    'Variabel berawalan NEXT_PUBLIC_ ditanam ke dalam hasil build, jadi ' +
    'menambahkannya saja tidak cukup — build harus diulang.'
  )
}

export function publicSupabaseConfig(): { url: string; key: string } {
  const problems = supabaseEnvProblems()
  if (problems.length > 0) throw new Error(describeEnvProblems(problems))
  return { url: url!, key: key! }
}
