/**
 * Pemetaan username lama ke alamat email Supabase Auth.
 *
 * Sistem lama memakai username (sheet "Users"), sedangkan Supabase Auth
 * memerlukan email. Pemetaannya deterministik dan disimpan di satu tempat ini
 * saja, supaya halaman login dan script pembuat akun tidak mungkin memakai
 * aturan yang berbeda.
 */
export const AUTH_EMAIL_DOMAIN = 'kas-pemudajlgede.local'

export function emailFor(identifier: string): string {
  const value = identifier.trim().toLowerCase()
  // Bila yang diketik memang sudah alamat email, pakai apa adanya.
  return value.includes('@') ? value : `${value}@${AUTH_EMAIL_DOMAIN}`
}
