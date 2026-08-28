import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { formatCompactIDR, formatDate, formatIDR, formatMonth, formatMonthShort } from '../src/lib/format'

describe('formatIDR', () => {
  it('memformat string numeric dari Postgres', () => {
    assert.equal(normalize(formatIDR('1121000.00')), 'Rp 1.121.000')
    assert.equal(normalize(formatIDR('15000.00')), 'Rp 15.000')
  })

  it('menampilkan sen hanya bila memang ada', () => {
    assert.equal(normalize(formatIDR('15000.50')), 'Rp 15.000,50')
  })

  it('memperlakukan nilai kosong sebagai nol, bukan NaN', () => {
    assert.equal(normalize(formatIDR(null)), 'Rp 0')
    assert.equal(normalize(formatIDR('')), 'Rp 0')
    assert.equal(normalize(formatIDR('bukan angka')), 'Rp 0')
  })
})

describe('formatDate', () => {
  /**
   * Kolom date Postgres tidak punya jam. Melewatkannya ke new Date() membuatnya
   * dibaca sebagai tengah malam UTC, sehingga di mesin yang zona waktunya di
   * belakang UTC tanggalnya mundur sehari. Untuk catatan keuangan itu fatal,
   * jadi pemotongannya dilakukan manual — dan diuji di sini.
   */
  it('tidak menggeser tanggal walau zona waktu mesin berbeda', () => {
    assert.equal(formatDate('2026-04-11'), '11 Apr 2026')
    assert.equal(formatDate('2026-01-01'), '01 Jan 2026')
    assert.equal(formatDate('2026-12-31'), '31 Des 2026')
  })

  it('menangani nilai kosong', () => {
    assert.equal(formatDate(null), '-')
    assert.equal(formatDate(''), '-')
  })
})

describe('formatMonth', () => {
  it('menampilkan nama bulan dalam bahasa Indonesia', () => {
    assert.equal(formatMonth('2026-04-01'), 'April 2026')
    assert.equal(formatMonth('2026-09-01'), 'September 2026')
  })

  it('memendekkan untuk label grafik', () => {
    assert.equal(formatMonthShort('2026-04-01'), 'Apr 26')
  })
})

describe('formatCompactIDR', () => {
  it('memendekkan angka besar untuk sumbu grafik', () => {
    assert.equal(formatCompactIDR(0), '0')
    assert.equal(formatCompactIDR(15000), '15 rb')
    assert.equal(formatCompactIDR(450000), '450 rb')
    assert.equal(formatCompactIDR(1121000), '1,1 jt')
  })
})

/** Intl menyisipkan non-breaking space setelah "Rp" pada sebagian runtime. */
function normalize(value: string): string {
  return value.replace(/ /g, ' ')
}
