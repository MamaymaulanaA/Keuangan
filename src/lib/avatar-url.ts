/**
 * Alamat avatar seorang anggota.
 *
 * Sengaja terpisah dari src/lib/avatar.ts, yang mengimpor DiceBear. Komponen
 * klien butuh alamatnya tetapi tidak butuh penggambarnya — kalau keduanya
 * berada di satu berkas, seluruh pustaka penggambar ikut terbawa ke bundel
 * browser hanya demi menyusun sebuah string.
 */

/**
 * Penanda versi gambar, ikut masuk ke URL.
 *
 * Avatar disajikan dengan cache immutable selama setahun. Tanpa penanda ini,
 * URL-nya tetap sama ketika gaya avatarnya diganti — sehingga browser dan CDN
 * terus menyajikan gambar lama, dan pergantian gaya tidak pernah terlihat.
 * Itu persis yang terjadi saat gaya berpindah dari notionists ke avataaars.
 *
 * NAIKKAN NILAINYA setiap kali gaya atau opsi di src/lib/avatar.ts berubah.
 * Nama gayanya ikut ditulis supaya ketidakcocokan mudah terlihat, dan ada uji
 * di tests/avatar.test.ts yang gagal bila keduanya tidak lagi sejalan.
 */
export const AVATAR_VERSION = 'avataaars-1'

export function avatarUrl(seed: string): string {
  return `/api/avatar/${encodeURIComponent(seed)}?v=${AVATAR_VERSION}`
}
