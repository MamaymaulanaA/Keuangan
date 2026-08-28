'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/session'
import { MoneyError, parseAmountInput, toMonthStart } from '@/lib/money'

/**
 * Aksi tulis untuk transaksi.
 *
 * Setiap aksi memeriksa peran di sini, lalu memanggil RPC yang memeriksanya
 * sekali lagi di Postgres dan mencatat audit dalam transaksi database yang
 * sama. Pemeriksaan di sisi Next.js memberi pesan yang enak dibaca; yang
 * benar-benar menegakkan aturan adalah yang di Postgres — ia tetap berlaku
 * walaupun seseorang memanggil API-nya langsung, di luar aplikasi ini.
 */

export type ActionState = { error: string | null; ok: boolean }

export const IDLE: ActionState = { error: null, ok: false }

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.')

const schema = z
  .object({
    id: z.string().uuid().optional(),
    type: z.enum(['pemasukan', 'pengeluaran']),
    occurred_on: dateString,
    period_month: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, 'Periode tidak valid.'),
    category_id: z.string().uuid('Kategori wajib dipilih.'),
    member_id: z.string().uuid().optional().or(z.literal('')),
    amount: z.string().min(1, 'Nominal wajib diisi.'),
    note: z.string().max(500, 'Keterangan terlalu panjang.').optional(),
  })
  .refine((v) => v.type !== 'pemasukan' || (v.member_id && v.member_id !== ''), {
    message: 'Anggota wajib dipilih untuk pemasukan.',
    path: ['member_id'],
  })

function read(formData: FormData) {
  return {
    id: (formData.get('id') as string) || undefined,
    type: formData.get('type'),
    occurred_on: formData.get('occurred_on'),
    period_month: formData.get('period_month'),
    category_id: formData.get('category_id'),
    member_id: (formData.get('member_id') as string) || '',
    amount: formData.get('amount'),
    note: (formData.get('note') as string) || '',
  }
}

/**
 * Menerjemahkan kegagalan menjadi kalimat yang bisa dibaca pengguna.
 * Pesan mentah Postgres tidak pernah ditampilkan apa adanya — ia membocorkan
 * nama constraint dan struktur tabel tanpa menolong siapa pun.
 */
function humanize(message: string): string {
  if (message.includes('transactions_code_key')) return 'Kode transaksi sudah dipakai.'
  if (message.includes('transactions_amount_positive')) return 'Nominal harus lebih besar dari nol.'
  if (message.includes('transactions_member_matches_type')) {
    return 'Pemasukan harus memiliki anggota.'
  }
  if (message.includes('Hanya admin')) return 'Hanya admin yang boleh mengubah data keuangan.'
  if (message.includes('tidak ditemukan')) return message
  return `Gagal menyimpan: ${message}`
}

export async function saveTransaction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const parsed = schema.safeParse(read(formData))
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data tidak lengkap.', ok: false }
  }

  let amount: string
  let periodMonth: string
  try {
    amount = parseAmountInput(parsed.data.amount)
    periodMonth = toMonthStart(parsed.data.period_month)
  } catch (e) {
    return { error: e instanceof MoneyError ? e.message : 'Nominal tidak valid.', ok: false }
  }

  const supabase = await createClient()
  const payload = {
    p_type: parsed.data.type,
    p_occurred_on: parsed.data.occurred_on,
    p_period_month: periodMonth,
    p_category_id: parsed.data.category_id,
    p_amount: amount,
    p_member_id: parsed.data.type === 'pemasukan' ? parsed.data.member_id || null : null,
    p_note: parsed.data.note ?? null,
  }

  const { error } = parsed.data.id
    ? await supabase.rpc('update_transaction', { p_id: parsed.data.id, ...payload })
    : await supabase.rpc('create_transaction', payload)

  if (error) return { error: humanize(error.message), ok: false }

  revalidatePath('/transaksi')
  revalidatePath('/dashboard')
  revalidatePath('/laporan')
  revalidatePath('/anggota')
  return { error: null, ok: true }
}

export async function setArchived(id: string, archived: boolean): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('set_transaction_archived', {
    p_id: id,
    p_archived: archived,
  })
  if (error) return { error: humanize(error.message), ok: false }

  revalidatePath('/transaksi')
  revalidatePath('/dashboard')
  revalidatePath('/laporan')
  revalidatePath('/anggota')
  return { error: null, ok: true }
}

export async function removeTransaction(id: string): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_transaction', { p_id: id })
  if (error) return { error: humanize(error.message), ok: false }

  revalidatePath('/transaksi')
  revalidatePath('/dashboard')
  revalidatePath('/laporan')
  revalidatePath('/anggota')
  return { error: null, ok: true }
}
