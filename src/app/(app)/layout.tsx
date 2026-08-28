import { AppShell } from '@/components/layout/app-shell'
import { requireProfile } from '@/lib/session'

/**
 * Seluruh halaman aplikasi bernaung di sini, dan requireProfile() dipanggil
 * sebelum satu pun anaknya dirender. Middleware sudah mengarahkan tamu ke
 * /login lebih awal, tetapi pemeriksaan ini yang sebenarnya menjaga: ia
 * berjalan di server pada setiap render, bukan bergantung pada redirect.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile()
  return <AppShell profile={profile}>{children}</AppShell>
}
