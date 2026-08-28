import 'server-only'

import { createAvatar } from '@dicebear/core'
import { notionistsNeutral } from '@dicebear/collection'

/**
 * Avatar anggota.
 *
 * Digambar dari benihnya, bukan diambil dari kumpulan berkas: dengan 29
 * anggota dan bisa bertambah, menyiapkan gambar satu per satu berarti suatu
 * hari ada anggota yang kehabisan jatah. Benihnya memakai kode anggota
 * (AGT-0001), yang tidak pernah berubah — jadi wajahnya tetap sama walaupun
 * namanya diperbaiki.
 *
 * Gaya "notionists neutral" dipilih setelah membandingkan empat belas gaya:
 * ia satu-satunya yang sekaligus ringan (3 KB, bukan 15 KB seperti versi
 * berwarnanya), menghasilkan 29 dari 29 wajah berbeda, dan garis tunggalnya
 * tidak bertabrakan dengan tabel keuangan di sekitarnya. Gaya "initials"
 * sempat dipertimbangkan tetapi hanya menghasilkan 14 dari 29 — banyak nama
 * berbagi huruf depan yang sama.
 *
 * Latar diambil dari nada aksen yang sudah dipakai di design token, sehingga
 * ragamnya terasa bagian dari sistem, bukan tempelan.
 */
const BACKGROUNDS = [
  'eff4ff', // brand-soft
  'ecfdf3', // in-soft
  'fffaeb', // warn-soft
  'fdf8f4', // peach
  'f5f8fd', // sky
  'f8f6fd', // lilac
  'f2f4f7', // netral
] as const

export function avatarSvg(seed: string): string {
  return createAvatar(notionistsNeutral, {
    seed,
    backgroundColor: [...BACKGROUNDS],
    radius: 50,
    scale: 92,
  }).toString()
}
