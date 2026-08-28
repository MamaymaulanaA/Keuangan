import { NextResponse } from 'next/server'
import { supabaseEnvProblems } from '@/lib/supabase/config'

/**
 * Diagnosis konfigurasi.
 *
 * Ada supaya kegagalan di produksi bisa dibaca dari luar tanpa harus membuka
 * log Vercel. Yang dilaporkan hanya ADA atau TIDAK ADA dan bentuknya benar
 * atau tidak — tidak ada satu pun nilai environment variable yang ikut
 * terkirim, termasuk yang berawalan NEXT_PUBLIC_.
 *
 * Endpoint ini terbuka tanpa login karena justru dipakai saat login belum bisa
 * dilakukan. Isinya tidak memberi keuntungan apa pun bagi penyerang: ia hanya
 * menyatakan apakah aplikasinya sudah dikonfigurasi.
 */
export const dynamic = 'force-dynamic'

type Check = { ok: boolean; detail: string }

export async function GET() {
  const problems = supabaseEnvProblems()

  const env: Record<string, Check> = {
    NEXT_PUBLIC_SUPABASE_URL: check(problems, 'NEXT_PUBLIC_SUPABASE_URL'),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: check(problems, 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY
      ? { ok: true, detail: 'terisi' }
      : { ok: false, detail: 'kosong — dibutuhkan sisi server' },
  }

  // Panggilan nyata ke Supabase. Kredensial yang benar tetapi project yang
  // dijeda atau salah alamat hanya ketahuan dari sini, bukan dari pemeriksaan
  // bentuk teks di atas.
  let supabase: Check = { ok: false, detail: 'tidak dicoba karena konfigurasi belum benar' }
  if (problems.length === 0) {
    try {
      const { publicSupabaseConfig } = await import('@/lib/supabase/config')
      const { url, key } = publicSupabaseConfig()
      const res = await fetch(`${url.replace(/\/$/, '')}/auth/v1/health`, {
        headers: { apikey: key },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      supabase = { ok: res.ok, detail: `HTTP ${res.status}` }
    } catch (e) {
      supabase = { ok: false, detail: e instanceof Error ? e.message : 'gagal dihubungi' }
    }
  }

  const ok = problems.length === 0 && env.SUPABASE_SERVICE_ROLE_KEY!.ok && supabase.ok

  return NextResponse.json(
    { ok, waktu: new Date().toISOString(), env, supabase },
    { status: ok ? 200 : 503 },
  )
}

function check(problems: { name: string; problem: string }[], name: string): Check {
  const found = problems.find((p) => p.name === name)
  return found ? { ok: false, detail: found.problem } : { ok: true, detail: 'terisi dan bentuknya benar' }
}
