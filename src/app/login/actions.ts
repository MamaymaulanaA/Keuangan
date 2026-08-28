'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { emailFor } from '@/lib/auth-email'
import type { LoginState } from '@/lib/action-state'

const schema = z.object({
  identifier: z.string().trim().min(1, 'Username wajib diisi.'),
  password: z.string().min(1, 'Password wajib diisi.'),
  next: z.string().optional(),
})

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    identifier: formData.get('identifier'),
    password: formData.get('password'),
    next: formData.get('next'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data tidak lengkap.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: emailFor(parsed.data.identifier),
    password: parsed.data.password,
  })

  if (error) {
    // Pesan disamakan untuk username salah dan password salah, supaya halaman
    // ini tidak bisa dipakai menebak username mana yang terdaftar.
    return { error: 'Username atau password salah.' }
  }

  // Hanya path internal yang diterima, sehingga parameter ?next= tidak bisa
  // dipakai mengarahkan pengguna ke situs lain setelah login.
  const target =
    parsed.data.next && /^\/(?!\/)/.test(parsed.data.next) ? parsed.data.next : '/dashboard'

  revalidatePath('/', 'layout')
  redirect(target)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}
