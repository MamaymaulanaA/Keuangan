/**
 * Pembacaan workbook warisan Google Apps Script.
 *
 * Semua pembersihan nilai dikumpulkan di sini supaya import dan rekonsiliasi
 * membaca angka yang sama persis. Yang ditangani:
 *  - sel kosong dan sel berisi spasi saja
 *  - spasi ganda / non-breaking space di dalam teks
 *  - tanggal Excel (serial maupun objek Date) tanpa pergeseran zona waktu
 *  - nominal rupiah bergaya "Rp 1.121.000,50" maupun angka mentah
 *  - baris yang seluruhnya kosong di bawah data
 *
 * Nominal TIDAK PERNAH melewati aritmetika floating point: ia dibaca menjadi
 * string desimal dan dijumlahkan sebagai bilangan bulat sen.
 */
import ExcelJS from 'exceljs'

export type RawUser = {
  username: string
  password: string
  role: string
  fullName: string
}

export type RawMember = {
  code: string
  fullName: string
  phone: string | null
  position: string
  status: string
  joinedOn: string
  rowNumber: number
}

export type RawTransaction = {
  code: string
  occurredOn: string
  periodMonth: string
  memberName: string | null
  category: string
  note: string | null
  amount: string
  recordedBy: string
  rowNumber: number
}

/* ------------------------------------------------------------------ */
/* Normalisasi nilai sel                                               */
/* ------------------------------------------------------------------ */

/** Membuka nilai sel yang dibungkus ExcelJS (rumus, rich text, hyperlink). */
function unwrap(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return null
  if (typeof value === 'object') {
    if (value instanceof Date) return value
    if ('result' in value) return unwrap((value as { result: ExcelJS.CellValue }).result)
    if ('text' in value) return (value as { text: string }).text
    if ('richText' in value) {
      return (value as { richText: { text: string }[] }).richText.map((r) => r.text).join('')
    }
    if ('hyperlink' in value) return (value as { text?: string }).text ?? null
  }
  return value
}

/** Teks bersih, atau null bila sel kosong / hanya berisi spasi. */
export function text(value: ExcelJS.CellValue): string | null {
  const raw = unwrap(value)
  if (raw === null || raw === undefined) return null
  if (raw instanceof Date) return isoDate(raw)

  const s = String(raw)
    .replace(/ /g, ' ') // non-breaking space
    .replace(/\s+/g, ' ')
    .trim()

  return s === '' ? null : s
}

function isoDate(d: Date): string {
  // ExcelJS mengembalikan tanggal sebagai tengah malam UTC. Membacanya dengan
  // getUTC* mencegah pergeseran satu hari di mesin yang zona waktunya di
  // belakang UTC — kesalahan yang paling sering muncul saat migrasi tanggal.
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Serial number Excel (hari sejak 1899-12-30) menjadi tanggal ISO. */
function serialToIso(serial: number): string {
  const ms = Math.round((serial - 25569) * 86400 * 1000)
  return isoDate(new Date(ms))
}

/**
 * Tanggal dalam bentuk ISO (YYYY-MM-DD).
 * Menerima objek Date, serial Excel, "2026-04-11", "11/04/2026", "11-04-2026".
 */
export function date(value: ExcelJS.CellValue, where: string): string {
  const raw = unwrap(value)
  if (raw === null || raw === undefined) {
    throw new Error(`Tanggal kosong pada ${where}`)
  }
  if (raw instanceof Date) return isoDate(raw)

  if (typeof raw === 'number') {
    if (raw < 1 || raw > 100000) throw new Error(`Serial tanggal tidak masuk akal (${raw}) pada ${where}`)
    return serialToIso(raw)
  }

  const s = String(raw).trim()

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (iso) {
    return `${iso[1]}-${iso[2]!.padStart(2, '0')}-${iso[3]!.padStart(2, '0')}`
  }

  // Format Indonesia: hari lebih dulu.
  const dmy = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s)
  if (dmy) {
    return `${dmy[3]}-${dmy[2]!.padStart(2, '0')}-${dmy[1]!.padStart(2, '0')}`
  }

  throw new Error(`Format tanggal tidak dikenali ("${s}") pada ${where}`)
}

/** Tanggal apa pun dipetakan ke hari pertama bulannya. */
export function monthStart(value: ExcelJS.CellValue, where: string): string {
  return `${date(value, where).slice(0, 7)}-01`
}

/**
 * Nominal sebagai string desimal dua angka di belakang koma.
 *
 * Dikembalikan sebagai string, bukan number, supaya nilainya masuk ke kolom
 * numeric Postgres tanpa sempat dibulatkan oleh floating point JavaScript.
 */
export function amount(value: ExcelJS.CellValue, where: string): string {
  const raw = unwrap(value)
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    throw new Error(`Nominal kosong pada ${where}`)
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) throw new Error(`Nominal bukan angka pada ${where}`)
    return raw.toFixed(2)
  }

  let s = String(raw)
    .replace(/ /g, ' ')
    .replace(/rp/gi, '')
    .replace(/\s/g, '')
    .trim()

  const negative = /^\(.*\)$/.test(s) || s.startsWith('-')
  s = s.replace(/[()\-+]/g, '')

  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')

  if (lastDot !== -1 && lastComma !== -1) {
    // Pemisah desimal adalah yang muncul paling belakang.
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (lastComma !== -1) {
    // Satu koma: desimal bila di belakangnya bukan tepat tiga digit
    // ("15.000,50" vs "15,000").
    const decimals = s.length - lastComma - 1
    s = decimals === 3 ? s.replace(/,/g, '') : s.replace(',', '.')
  } else if (lastDot !== -1) {
    const decimals = s.length - lastDot - 1
    if (decimals === 3) s = s.replace(/\./g, '')
  }

  if (!/^\d+(\.\d+)?$/.test(s)) {
    throw new Error(`Format nominal tidak dikenali ("${String(raw)}") pada ${where}`)
  }

  const n = Number(s)
  if (!Number.isFinite(n)) throw new Error(`Nominal tidak valid pada ${where}`)
  return (negative ? -n : n).toFixed(2)
}

/** Nomor telepon: hanya digit dan tanda plus di depan yang dipertahankan. */
export function phone(value: ExcelJS.CellValue): string | null {
  const raw = unwrap(value)
  if (raw === null || raw === undefined) return null

  // Sheets menyimpan nomor telepon sebagai angka, sehingga nol di depan sudah
  // hilang sejak di sumber. Digit yang tersisa disalin apa adanya — menambah
  // "0" berarti mengarang satu digit yang tidak ada di data lama.
  const s = typeof raw === 'number' ? String(Math.trunc(raw)) : String(raw)
  const cleaned = s.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '')
  return cleaned === '' ? null : cleaned
}

/* ------------------------------------------------------------------ */
/* Pembacaan sheet                                                     */
/* ------------------------------------------------------------------ */

function sheet(wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const ws = wb.getWorksheet(name)
  if (!ws) throw new Error(`Sheet "${name}" tidak ada di workbook.`)
  return ws
}

/** Baris dianggap habis bila kolom pertamanya kosong. */
function isBlank(row: ExcelJS.Row): boolean {
  return text(row.getCell(1).value) === null
}

export type Workbook = {
  users: RawUser[]
  members: RawMember[]
  incomes: RawTransaction[]
  expenses: RawTransaction[]
}

export async function readWorkbook(path: string): Promise<Workbook> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(path)

  const users: RawUser[] = []
  sheet(wb, 'Users').eachRow((row, n) => {
    if (n === 1 || isBlank(row)) return
    const username = text(row.getCell(1).value)
    const password = text(row.getCell(2).value)
    const role = text(row.getCell(3).value)
    const fullName = text(row.getCell(4).value)
    if (!username || !password || !role || !fullName) {
      throw new Error(`Users baris ${n}: ada kolom wajib yang kosong.`)
    }
    users.push({ username, password, role, fullName })
  })

  const members: RawMember[] = []
  sheet(wb, 'Anggota').eachRow((row, n) => {
    if (n === 1 || isBlank(row)) return
    const code = text(row.getCell(1).value)
    const fullName = text(row.getCell(2).value)
    const position = text(row.getCell(4).value)
    const status = text(row.getCell(5).value)
    if (!code || !fullName || !position || !status) {
      throw new Error(`Anggota baris ${n}: ada kolom wajib yang kosong.`)
    }
    members.push({
      code,
      fullName,
      phone: phone(row.getCell(3).value),
      position,
      status,
      joinedOn: date(row.getCell(6).value, `Anggota baris ${n}`),
      rowNumber: n,
    })
  })

  // Pemasukan punya kolom Nama_Anggota di posisi 4; Pengeluaran tidak, sehingga
  // seluruh kolom sesudahnya bergeser satu ke kiri.
  const incomes: RawTransaction[] = []
  sheet(wb, 'Pemasukan').eachRow((row, n) => {
    if (n === 1 || isBlank(row)) return
    const where = `Pemasukan baris ${n}`
    const code = text(row.getCell(1).value)
    const memberName = text(row.getCell(4).value)
    const category = text(row.getCell(5).value)
    const recordedBy = text(row.getCell(8).value)
    if (!code) throw new Error(`${where}: ID_Transaksi kosong.`)
    if (!memberName) throw new Error(`${where}: Nama_Anggota kosong.`)
    if (!category) throw new Error(`${where}: Kategori kosong.`)
    incomes.push({
      code,
      occurredOn: date(row.getCell(2).value, where),
      periodMonth: monthStart(row.getCell(3).value, where),
      memberName,
      category,
      note: text(row.getCell(6).value),
      amount: amount(row.getCell(7).value, where),
      recordedBy: recordedBy ?? 'Administrator',
      rowNumber: n,
    })
  })

  const expenses: RawTransaction[] = []
  sheet(wb, 'Pengeluaran').eachRow((row, n) => {
    if (n === 1 || isBlank(row)) return
    const where = `Pengeluaran baris ${n}`
    const code = text(row.getCell(1).value)
    const category = text(row.getCell(4).value)
    const recordedBy = text(row.getCell(7).value)
    if (!code) throw new Error(`${where}: ID_Transaksi kosong.`)
    if (!category) throw new Error(`${where}: Kategori kosong.`)
    expenses.push({
      code,
      occurredOn: date(row.getCell(2).value, where),
      periodMonth: monthStart(row.getCell(3).value, where),
      memberName: null,
      category,
      note: text(row.getCell(5).value),
      amount: amount(row.getCell(6).value, where),
      recordedBy: recordedBy ?? 'Administrator',
      rowNumber: n,
    })
  })

  return { users, members, incomes, expenses }
}

/* ------------------------------------------------------------------ */
/* Aritmetika uang                                                     */
/* ------------------------------------------------------------------ */

/** "15000.00" menjadi 1500000 sen. Penjumlahan dilakukan sebagai integer. */
export function toCents(decimal: string): bigint {
  const negative = decimal.startsWith('-')
  const [whole = '0', frac = ''] = decimal.replace('-', '').split('.')
  const cents = BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0').slice(0, 2))
  return negative ? -cents : cents
}

export function sumCents(values: string[]): bigint {
  return values.reduce<bigint>((acc, v) => acc + toCents(v), 0n)
}

export function formatCents(cents: bigint): string {
  const negative = cents < 0n
  const abs = negative ? -cents : cents
  const whole = abs / 100n
  const frac = abs % 100n
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const tail = frac === 0n ? '' : `,${frac.toString().padStart(2, '0')}`
  return `${negative ? '-' : ''}Rp ${grouped}${tail}`
}
