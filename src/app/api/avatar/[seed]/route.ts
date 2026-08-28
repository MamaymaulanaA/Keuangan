import { avatarSvg } from '@/lib/avatar'

/**
 * Menggambar avatar dari benihnya.
 *
 * Hasilnya hanya bergantung pada benih, jadi ia bisa disimpan cache selamanya
 * — permintaan berikutnya tidak pernah menyentuh fungsi ini lagi. Itu sebabnya
 * avatar tidak menambah beban meskipun muncul di setiap baris tabel.
 *
 * Terbuka tanpa login. Yang dihasilkan hanya gambar dari sebuah teks; ia
 * digambar untuk benih apa pun, sehingga tidak bisa dipakai menebak kode
 * anggota mana yang benar-benar ada.
 */
export async function GET(_request: Request, context: { params: Promise<{ seed: string }> }) {
  const { seed } = await context.params

  // Benih dibatasi panjangnya supaya permintaan bertubi dengan teks raksasa
  // tidak bisa dipakai membebani fungsi ini.
  const svg = avatarSvg(decodeURIComponent(seed).slice(0, 64))

  return new Response(svg, {
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': 'public, max-age=31536000, immutable',
    },
  })
}
