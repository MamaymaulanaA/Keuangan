import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { AVATAR_VERSION, avatarUrl } from '../src/lib/avatar-url'

/**
 * Penjaga terhadap kesalahan yang sudah pernah terjadi: gaya avatar diganti,
 * tetapi URL-nya tidak, sehingga browser terus menyajikan gambar lama dari
 * cache immutable dan pergantiannya tidak pernah terlihat siapa pun.
 */
describe('versi avatar', () => {
  it('menyebut gaya yang benar-benar dipakai', () => {
    const source = readFileSync(new URL('../src/lib/avatar.ts', import.meta.url), 'utf8')
    const used = /createAvatar\(\s*([A-Za-z0-9_]+)/.exec(source)?.[1]

    assert.ok(used, 'gaya avatar tidak terbaca dari src/lib/avatar.ts')
    assert.ok(
      AVATAR_VERSION.startsWith(used.toLowerCase()),
      `AVATAR_VERSION ("${AVATAR_VERSION}") tidak sejalan dengan gaya "${used}". ` +
        'Ganti gaya berarti menaikkan versinya, kalau tidak avatar lama tetap ' +
        'tersaji dari cache.',
    )
  })

  it('menyertakan versi di URL supaya cache lama tidak menempel', () => {
    const url = avatarUrl('AGT-0001')
    assert.ok(url.includes(`v=${AVATAR_VERSION}`), url)
    assert.ok(url.startsWith('/api/avatar/AGT-0001?'), url)
  })
})
