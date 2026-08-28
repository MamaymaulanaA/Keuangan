/**
 * Penanganan nominal yang diketik pengguna.
 *
 * Hasilnya selalu string desimal ("15000.00"), bukan number, supaya nilainya
 * masuk ke kolom numeric Postgres tanpa pernah melewati floating point.
 * Penjumlahan apa pun atas nominal dikerjakan Postgres, bukan di sini.
 */

export class MoneyError extends Error {}

/**
 * Menerima gaya penulisan yang wajar dipakai orang Indonesia:
 * "15000", "15.000", "Rp 15.000", "15.000,50", "15000.50".
 */
export function parseAmountInput(raw: string): string {
  let s = String(raw ?? '')
    .replace(/ /g, ' ')
    .replace(/rp/gi, '')
    .replace(/\s/g, '')
    .trim()

  if (s === '') throw new MoneyError('Nominal wajib diisi.')

  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')

  if (lastDot !== -1 && lastComma !== -1) {
    // Pemisah desimal adalah yang muncul paling belakang.
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (lastComma !== -1) {
    // Satu koma: dianggap pemisah ribuan hanya bila di belakangnya tepat tiga
    // digit ("15,000"), selain itu desimal ("15,5").
    const decimals = s.length - lastComma - 1
    s = decimals === 3 ? s.replace(/,/g, '') : s.replace(',', '.')
  } else if (lastDot !== -1) {
    const decimals = s.length - lastDot - 1
    if (decimals === 3) s = s.replace(/\./g, '')
  }

  if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    throw new MoneyError('Format nominal tidak dikenali. Contoh: 15000 atau 15.000')
  }

  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) throw new MoneyError('Nominal harus lebih besar dari nol.')
  if (n > 999_999_999_999) throw new MoneyError('Nominal terlalu besar.')

  return n.toFixed(2)
}

/** "2026-04" atau "2026-04-11" menjadi "2026-04-01". */
export function toMonthStart(value: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(String(value ?? '').trim())
  if (!m) throw new MoneyError('Periode tidak valid.')
  return `${m[1]}-${m[2]}-01`
}
