import 'server-only'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { resolveUserId } from '@/lib/supabase/claims'
import type { Profile } from '@/lib/types'

/**
 * Pengguna yang sedang masuk beserta perannya.
 *
 * Dibungkus cache() supaya satu render halaman hanya sekali menanyakannya ke
 * Supabase, walaupun layout, sidebar, dan halaman sama-sama memerlukannya.
 *
 * Tokennya diverifikasi, bukan sekadar dibaca: resolveUserId() memeriksa
 * tanda tangannya secara kriptografis. Yang dihindari hanyalah panggilan
 * jaringan yang tidak perlu, bukan pemeriksaannya — cookie yang dipalsukan
 * tetap ditolak, dan Row Level Security memeriksanya sekali lagi di Postgres.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient()
  const cookieStore = await cookies()

  const userId = await resolveUserId(supabase, cookieStore.getAll())
  if (!userId) return null

  const { data } = await supabase
    .from('profiles')
    .select('id, username, full_name, role')
    .eq('id', userId)
    .maybeSingle()

  return (data as Profile | null) ?? null
})

/** Halaman yang menuntut pengguna sudah masuk. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getCurrentProfile()
  if (!profile) redirect('/login')
  return profile
}

/**
 * Aksi yang menuntut peran admin.
 *
 * Ini lapis pertama; lapis keduanya ada di Postgres — setiap RPC tulis
 * memanggil assert_admin() sendiri. Menyembunyikan tombol di frontend saja
 * tidak pernah dianggap cukup.
 */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile()
  if (profile.role !== 'admin') {
    throw new Error('Hanya admin yang boleh mengubah data keuangan.')
  }
  return profile
}

export async function isAdmin(): Promise<boolean> {
  const profile = await getCurrentProfile()
  return profile?.role === 'admin'
}
