import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { publicSupabaseConfig } from './config'

/**
 * Klien Supabase untuk server component, server action, dan route handler.
 *
 * Memakai kunci publishable dan sesi milik pengguna, sehingga seluruh
 * pembacaan tetap tunduk pada Row Level Security. Inilah klien yang dipakai
 * hampir di seluruh aplikasi.
 */
export async function createClient() {
  const cookieStore = await cookies()
  const { url, key } = publicSupabaseConfig()

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Server component tidak boleh menulis cookie. Proxy yang
          // menyegarkan sesi, jadi kegagalan di sini memang diabaikan.
        }
      },
    },
  })
}
