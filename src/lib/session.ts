import 'server-only'

import { redirect } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'

/**
 * Pengguna yang sedang masuk beserta perannya.
 *
 * Dibungkus cache() supaya satu render halaman hanya sekali menanyakannya ke
 * Supabase, walaupun layout, sidebar, dan halaman sama-sama memerlukannya.
 *
 * Memakai getUser(), bukan getSession(): getUser() memverifikasi token ke
 * server auth, sedangkan getSession() hanya membaca cookie yang bisa dipalsukan.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient()

  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return null

  const { data } = await supabase
    .from('profiles')
    .select('id, username, full_name, role')
    .eq('id', auth.user.id)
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
