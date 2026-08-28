import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MoneyError, parseAmountInput, toMonthStart } from '../src/lib/money'
import { formatCents, sumCents, toCents } from '../scripts/lib/excel'

/**
 * Yang diuji di sini adalah tempat uang paling mudah rusak diam-diam:
 * penafsiran titik dan koma, dan penjumlahan yang tidak boleh melewati
 * floating point. Kesalahan di dua tempat itu tidak memunculkan error —
 * ia hanya menghasilkan saldo yang salah.
 */

describe('parseAmountInput', () => {
  it('menerima angka polos', () => {
    assert.equal(parseAmountInput('15000'), '15000.00')
  })

  it('menerima titik sebagai pemisah ribuan', () => {
    assert.equal(parseAmountInput('15.000'), '15000.00')
    assert.equal(parseAmountInput('1.121.000'), '1121000.00')
  })

  it('menerima koma sebagai pemisah desimal', () => {
    assert.equal(parseAmountInput('15.000,50'), '15000.50')
    assert.equal(parseAmountInput('15,5'), '15.50')
  })

  it('menganggap koma dengan tepat tiga digit sebagai pemisah ribuan', () => {
    assert.equal(parseAmountInput('15,000'), '15000.00')
  })

  it('membuang Rp, spasi, dan non-breaking space', () => {
    assert.equal(parseAmountInput('Rp 25.000'), '25000.00')
    assert.equal(parseAmountInput('Rp 25.000'), '25000.00')
  })

  it('menolak nol dan nilai negatif', () => {
    assert.throws(() => parseAmountInput('0'), MoneyError)
    assert.throws(() => parseAmountInput('-5000'), MoneyError)
  })

  it('menolak yang bukan angka', () => {
    assert.throws(() => parseAmountInput('lima belas ribu'), MoneyError)
    assert.throws(() => parseAmountInput(''), MoneyError)
  })
})

describe('toMonthStart', () => {
  it('memetakan tanggal apa pun ke hari pertama bulannya', () => {
    assert.equal(toMonthStart('2026-04'), '2026-04-01')
    assert.equal(toMonthStart('2026-04-19'), '2026-04-01')
  })

  it('menolak nilai yang tidak berbentuk tanggal', () => {
    assert.throws(() => toMonthStart('April'), MoneyError)
  })
})

describe('aritmetika sen', () => {
  it('mengubah string desimal menjadi sen tanpa pembulatan', () => {
    assert.equal(toCents('15000.00'), 1500000n)
    assert.equal(toCents('0.10'), 10n)
    assert.equal(toCents('0.07'), 7n)
  })

  it('menjumlahkan tanpa galat floating point', () => {
    // 0.1 + 0.2 dalam floating point menghasilkan 0.30000000000000004.
    assert.equal(sumCents(['0.10', '0.20']), 30n)
    assert.notEqual(0.1 + 0.2, 0.3)
  })

  it('menjumlahkan seluruh nilai yang ada di workbook lama', () => {
    // 68 transaksi bernilai Rp 1.121.000 sesuai sheet Pemasukan.
    const values = [
      ...Array<string>(55).fill('15000.00'),
      ...Array<string>(5).fill('20000.00'),
      ...Array<string>(1).fill('21000.00'),
      ...Array<string>(7).fill('25000.00'),
    ]
    assert.equal(values.length, 68)
    assert.equal(sumCents(values), 112100000n)
  })

  it('memformat sen kembali menjadi rupiah', () => {
    assert.equal(formatCents(112100000n), 'Rp 1.121.000')
    assert.equal(formatCents(1500050n), 'Rp 15.000,50')
    assert.equal(formatCents(0n), 'Rp 0')
    assert.equal(formatCents(-1500000n), '-Rp 15.000')
  })
})
