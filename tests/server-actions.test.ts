import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

/**
 * Berkas yang ditandai 'use server' hanya boleh mengekspor fungsi async.
 *
 * Melanggarnya tidak menghasilkan error apa pun saat typecheck, lint, maupun
 * build. Ia baru meledak ketika action dipanggil pengguna, dan di produksi
 * pesannya sudah diminifikasi menjadi "Minified React error #441" — kalimat
 * yang tidak menyebut berkas, baris, maupun penyebabnya.
 *
 * Itu persis yang terjadi: `export const IDLE = { ... }` di tiga berkas action
 * membuat seluruh tombol Simpan gagal, dan tidak satu pun tahap pemeriksaan
 * otomatis menangkapnya. Karena itu aturannya dijaga di sini.
 */
describe('berkas Server Action', () => {
  const files = execFileSync('git', ['ls-files', 'src/**/*.ts', 'src/**/*.tsx'], {
    encoding: 'utf8',
  })
    .trim()
    .split('\n')
    .filter((f) => {
      const head = readFileSync(f, 'utf8').slice(0, 200)
      return /^\s*['"]use server['"]/.test(head)
    })

  it('ada berkas yang diperiksa', () => {
    assert.ok(files.length > 0, 'tidak ada berkas use server yang ditemukan')
  })

  for (const file of files) {
    it(`${file} hanya mengekspor fungsi async`, () => {
      const source = readFileSync(file, 'utf8')
      const offenders: string[] = []

      for (const line of source.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('export')) continue

        // Tipe dihapus saat kompilasi, jadi ia tidak pernah sampai ke runtime.
        if (/^export\s+(type|interface)\b/.test(trimmed)) continue
        if (/^export\s+async\s+function\b/.test(trimmed)) continue

        offenders.push(trimmed)
      }

      assert.deepEqual(
        offenders,
        [],
        `${file} mengekspor sesuatu yang bukan fungsi async:\n  ${offenders.join('\n  ')}\n` +
          'Pindahkan konstanta dan tipe ke modul biasa, misalnya src/lib/action-state.ts.',
      )
    })
  }
})
