import 'server-only'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { publicSupabaseConfig } from './config'

/**
 * Klien service role.
 *
 * MEMBYPASS Row Level Security. Modul ini diberi tanda `server-only`, sehingga
 * mengimpornya dari komponen klien membuat build gagal — bukan diam-diam
 * mengirim kunci rahasia ke browser.
 *
 * Dipakai sangat terbatas: hanya untuk hal yang memang tidak mungkin
 * dikerjakan dengan sesi pengguna, misalnya menghitung upaya login atau
 * administrasi akun. Seluruh CRUD keuangan tetap lewat RPC beraudit dengan
 * sesi pengguna.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY belum diatur di environment server.')
  }

  return createSupabaseClient(publicSupabaseConfig().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
