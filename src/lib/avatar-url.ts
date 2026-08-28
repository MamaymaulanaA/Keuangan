/**
 * Alamat avatar seorang anggota.
 *
 * Sengaja terpisah dari src/lib/avatar.ts, yang mengimpor DiceBear. Komponen
 * klien butuh alamatnya tetapi tidak butuh penggambarnya — kalau keduanya
 * berada di satu berkas, seluruh pustaka penggambar ikut terbawa ke bundel
 * browser hanya demi menyusun sebuah string.
 */
export function avatarUrl(seed: string): string {
  return `/api/avatar/${encodeURIComponent(seed)}`
}
