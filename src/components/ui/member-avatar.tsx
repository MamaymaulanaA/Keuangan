import { avatarUrl } from '@/lib/avatar-url'

/**
 * Avatar anggota.
 *
 * Memakai <img> biasa, bukan next/image. Berkasnya SVG berukuran tiga kilobyte
 * yang sudah disajikan dengan cache immutable; melewatkannya ke pengoptimal
 * gambar tidak mengecilkan apa pun dan justru menambah satu lapis pemrosesan
 * berbayar di setiap permintaan.
 */
export function MemberAvatar({
  seed,
  name,
  size = 28,
  className = '',
}: {
  seed: string
  name?: string | null
  size?: number
  className?: string
}) {
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={avatarUrl(seed)}
        alt={name ? `Avatar ${name}` : ''}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
      />
    </span>
  )
}
