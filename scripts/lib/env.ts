/**
 * Pemuat environment untuk script CLI.
 *
 * Next.js membaca .env.local sendiri saat runtime, tetapi script yang
 * dijalankan lewat tsx tidak. Berkas ini menyamakan keduanya sehingga
 * `npm run db:import` memakai kredensial yang sama persis dengan aplikasi.
 */
import { config } from 'dotenv'
import { resolve } from 'node:path'

config({ path: resolve(process.cwd(), '.env.local') })

export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value || value.trim() === '') {
    throw new Error(
      `Environment variable ${name} belum diisi. Salin .env.example menjadi .env.local lalu lengkapi nilainya.`,
    )
  }
  return value.trim()
}

export function optionalEnv(name: string): string | undefined {
  const value = process.env[name]
  return value && value.trim() !== '' ? value.trim() : undefined
}
