/**
 * Bentuk hasil yang dikembalikan setiap Server Action, beserta nilai awalnya.
 *
 * Berada di berkas tersendiri, BUKAN di dalam actions.ts, karena berkas yang
 * ditandai 'use server' hanya boleh mengekspor fungsi async. Mengekspor sebuah
 * objek dari sana lolos typecheck, lolos lint, dan lolos build — lalu gagal
 * saat action benar-benar dipanggil, dengan pesan yang diminifikasi di
 * produksi menjadi sekadar "Minified React error #441".
 *
 * Ada uji di tests/server-actions.test.ts yang menjaga aturan ini.
 */
export type ActionState = { error: string | null; ok: boolean }

export const IDLE: ActionState = { error: null, ok: false }

export type LoginState = { error: string | null }

export const LOGIN_IDLE: LoginState = { error: null }
