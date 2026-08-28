import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Menentukan siapa pemanggilnya, semurah mungkin.
 *
 * auth.getUser() selalu menembak jaringan ke server auth Supabase. Dipanggil
 * di proxy dan di layout, ia menambah dua perjalanan berurutan pada SETIAP
 * perpindahan halaman — dan itulah yang membuat klik terasa menggantung
 * sebelum apa pun berubah.
 *
 * Project ini menandatangani token dengan kunci asimetris (ES256), sehingga
 * getClaims() bisa memverifikasinya secara kriptografis di dalam fungsi ini,
 * tanpa jaringan. Kuncinya publik dan di-cache oleh pustakanya.
 *
 * Tiga tingkat, dari yang paling murah:
 *   1. Tidak ada cookie sesi sama sekali -> tamu. Nol panggilan jaringan.
 *   2. Ada cookie -> verifikasi tanda tangan secara lokal.
 *   3. Verifikasi gagal (token kedaluwarsa) -> getUser(), yang sekaligus
 *      menyegarkan token. Hanya di sini jaringan tersentuh.
 *
 * Batas keamanannya tidak berubah. Token yang sama tetap dikirim ke Postgres
 * dan diperiksa ulang di sana oleh Row Level Security; fungsi ini hanya
 * memutuskan ke mana pengguna diarahkan.
 */
export function hasSessionCookie(cookies: { name: string }[]): boolean {
  return cookies.some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'))
}

export async function resolveUserId(
  supabase: SupabaseClient,
  cookies: { name: string }[],
): Promise<string | null> {
  if (!hasSessionCookie(cookies)) return null

  const { data } = await supabase.auth.getClaims()
  const sub = data?.claims?.sub
  if (typeof sub === 'string' && sub !== '') return sub

  // Tanda tangan tidak bisa diverifikasi atau tokennya sudah lewat masa
  // berlaku. getUser() menyegarkannya bila memang masih bisa disegarkan.
  const { data: user } = await supabase.auth.getUser()
  return user.user?.id ?? null
}
