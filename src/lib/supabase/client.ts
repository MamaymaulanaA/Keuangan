'use client'

import { createBrowserClient } from '@supabase/ssr'

/**
 * Klien Supabase untuk browser.
 *
 * Hanya kunci publishable yang sampai ke sini. Kunci itu aman terekspos:
 * seluruh akses lewatnya dibatasi Row Level Security, dan tabel aplikasi
 * sama sekali tidak punya policy tulis — perubahan data hanya bisa lewat RPC
 * yang memeriksa peran pemanggil di sisi Postgres.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  )
}
