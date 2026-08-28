import 'server-only'

import { createAvatar } from '@dicebear/core'
import { avataaars } from '@dicebear/collection'

/**
 * Avatar anggota.
 *
 * Digambar dari benihnya, bukan diambil dari kumpulan berkas: dengan 29
 * anggota dan bisa bertambah, menyiapkan gambar satu per satu berarti suatu
 * hari ada anggota yang kehabisan jatah. Benihnya memakai kode anggota
 * (AGT-0001), yang tidak pernah berubah — jadi wajahnya tetap sama walaupun
 * namanya diperbaiki.
 *
 * Gaya "avataaars" dipilih mengikuti contoh yang diminta. Ia menghasilkan 29
 * dari 29 wajah berbeda pada 5,5 KB per avatar. Ukuran itu tidak jadi soal
 * karena avatar disajikan lewat route ber-cache permanen: setiap wajah diminta
 * sekali seumur hidup deployment, bukan pada tiap muat halaman.
 *
 * Latar diambil dari nada aksen yang sudah dipakai di design token, sehingga
 * ragam warnanya terasa bagian dari sistem, bukan tempelan.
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
  return createAvatar(avataaars, {
    seed,
    backgroundColor: [...BACKGROUNDS],
    radius: 50,
    scale: 90,
  }).toString()
}
