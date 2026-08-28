import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Klien Supabase untuk server component, server action, dan route handler.
 *
 * Memakai kunci publishable dan sesi milik pengguna, sehingga seluruh
 * pembacaan tetap tunduk pada Row Level Security. Inilah klien yang dipakai
 * hampir di seluruh aplikasi.
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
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
            // Server component tidak boleh menulis cookie. Middleware yang
            // menyegarkan sesi, jadi kegagalan di sini memang diabaikan.
          }
        },
      },
    },
  )
}
