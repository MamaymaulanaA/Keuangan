import { AppShell } from '@/components/layout/app-shell'
import { getCurrentProfile } from '@/lib/session'

/**
 * Kerangka bersama untuk halaman publik maupun halaman pengurus.
 *
 * Layout ini sengaja TIDAK mewajibkan login: Dashboard, Transaksi, dan Laporan
 * terbuka untuk umum. Yang menjaga adalah halamannya masing-masing — Anggota,
 * Kategori, dan Jejak Audit memanggil requireProfile() sendiri — dan di
 * belakangnya Row Level Security, yang tetap berlaku walaupun seseorang
 * memanggil API-nya di luar aplikasi ini.
 *
 * Menaruh penjagaan di halaman, bukan di layout, membuat satu berkas halaman
 * tetap melayani publik dan pengurus sekaligus. Tidak ada salinan tampilan
 * yang bisa perlahan berbeda satu sama lain.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile()
  return <AppShell profile={profile}>{children}</AppShell>
}
