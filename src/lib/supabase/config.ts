/**
 * Konfigurasi Supabase yang boleh dibaca browser.
 *
 * Dibaca sebagai properti literal `process.env.NEXT_PUBLIC_...`, bukan lewat
 * variabel indeks, karena Next.js menanam nilainya saat build dengan cara
 * mencocokkan teks — `process.env[nama]` tidak ikut tertanam dan selalu
 * undefined di browser.
 *
 * Pemeriksaannya dijalankan di dalam fungsi, bukan di tingkat modul: kalau ia
 * melempar saat modul dimuat, build ikut gagal dan pesannya tenggelam di log
 * bundler. Di dalam fungsi, kegagalannya muncul saat request dengan kalimat
 * yang menyebut apa yang kurang.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

export function publicSupabaseConfig(): { url: string; key: string } {
  const missing = [
    !url && 'NEXT_PUBLIC_SUPABASE_URL',
    !publishableKey && 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  ].filter(Boolean)

  if (missing.length > 0) {
    throw new Error(
      `Konfigurasi Supabase belum lengkap: ${missing.join(' dan ')} kosong. ` +
        'Isi di Vercel > Settings > Environment Variables untuk environment ' +
        'Production, lalu Redeploy. Variabel berawalan NEXT_PUBLIC_ ditanam ke ' +
        'dalam hasil build, sehingga menambahkannya saja tidak cukup — build ' +
        'harus diulang agar nilainya ikut terbawa.',
    )
  }

  return { url: url!, key: publishableKey! }
}
