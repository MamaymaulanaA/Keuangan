'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/session'

export type ActionState = { error: string | null; ok: boolean }
export const IDLE: ActionState = { error: null, ok: false }

const schema = z.object({
  id: z.string().uuid().optional(),
  full_name: z.string().trim().min(2, 'Nama minimal 2 huruf.').max(120, 'Nama terlalu panjang.'),
  // Nomor telepon disimpan apa adanya seperti di data lama; hanya digit dan
  // tanda plus yang dipertahankan supaya kolomnya tetap seragam.
  phone: z
    .string()
    .trim()
    .max(24, 'Nomor terlalu panjang.')
    .optional()
    .transform((v) => (v ? v.replace(/[^\d+]/g, '') : '')),
  position_id: z.coerce.number().int().positive('Jabatan wajib dipilih.'),
  status: z.enum(['Aktif', 'Nonaktif']),
  joined_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal bergabung tidak valid.'),
})

function humanize(message: string): string {
  if (message.includes('members_full_name_key')) return 'Nama anggota itu sudah terdaftar.'
  if (message.includes('members_code_key')) return 'Kode anggota sudah dipakai.'
  if (message.includes('Hanya admin')) return 'Hanya admin yang boleh mengubah data anggota.'
  if (message.includes('masih memiliki')) return message
  if (message.includes('tidak ditemukan')) return message
  return `Gagal menyimpan: ${message}`
}

export async function saveMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const parsed = schema.safeParse({
    id: (formData.get('id') as string) || undefined,
    full_name: formData.get('full_name'),
    phone: (formData.get('phone') as string) || '',
    position_id: formData.get('position_id'),
    status: formData.get('status'),
    joined_on: formData.get('joined_on'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data tidak lengkap.', ok: false }
  }

  const supabase = await createClient()
  const payload = {
    p_full_name: parsed.data.full_name,
    p_position_id: parsed.data.position_id,
    p_status: parsed.data.status,
    p_joined_on: parsed.data.joined_on,
    p_phone: parsed.data.phone || null,
  }

  const { error } = parsed.data.id
    ? await supabase.rpc('update_member', { p_id: parsed.data.id, ...payload })
    : await supabase.rpc('create_member', payload)

  if (error) return { error: humanize(error.message), ok: false }

  revalidatePath('/anggota')
  revalidatePath('/dashboard')
  revalidatePath('/laporan')
  return { error: null, ok: true }
}

export async function removeMember(id: string): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_member', { p_id: id })
  if (error) return { error: humanize(error.message), ok: false }

  revalidatePath('/anggota')
  revalidatePath('/dashboard')
  revalidatePath('/laporan')
  return { error: null, ok: true }
}
