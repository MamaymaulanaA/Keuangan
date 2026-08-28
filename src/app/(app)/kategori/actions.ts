'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/session'

export type ActionState = { error: string | null; ok: boolean }
export const IDLE: ActionState = { error: null, ok: false }

const createSchema = z.object({
  name: z.string().trim().min(2, 'Nama kategori minimal 2 huruf.').max(80, 'Nama terlalu panjang.'),
  type: z.enum(['pemasukan', 'pengeluaran']),
})

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, 'Nama kategori minimal 2 huruf.').max(80, 'Nama terlalu panjang.'),
  is_active: z.union([z.literal('on'), z.literal('')]).optional(),
})

function humanize(message: string): string {
  if (message.includes('categories_name_type_key')) {
    return 'Kategori dengan nama dan jenis itu sudah ada.'
  }
  if (message.includes('Hanya admin')) return 'Hanya admin yang boleh mengubah kategori.'
  if (message.includes('masih dipakai')) return message
  if (message.includes('tidak ditemukan')) return message
  return `Gagal menyimpan: ${message}`
}

export async function saveCategory(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const supabase = await createClient()
  const id = (formData.get('id') as string) || ''

  if (id) {
    const parsed = updateSchema.safeParse({
      id,
      name: formData.get('name'),
      is_active: (formData.get('is_active') as string) ?? '',
    })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Data tidak lengkap.', ok: false }
    }

    const { error } = await supabase.rpc('update_category', {
      p_id: parsed.data.id,
      p_name: parsed.data.name,
      p_is_active: parsed.data.is_active === 'on',
    })
    if (error) return { error: humanize(error.message), ok: false }
  } else {
    const parsed = createSchema.safeParse({
      name: formData.get('name'),
      type: formData.get('type'),
    })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Data tidak lengkap.', ok: false }
    }

    const { error } = await supabase.rpc('create_category', {
      p_name: parsed.data.name,
      p_type: parsed.data.type,
    })
    if (error) return { error: humanize(error.message), ok: false }
  }

  revalidatePath('/kategori')
  revalidatePath('/transaksi')
  revalidatePath('/dashboard')
  return { error: null, ok: true }
}

export async function removeCategory(id: string): Promise<ActionState> {
  try {
    await requireAdmin()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Tidak diizinkan.', ok: false }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_category', { p_id: id })
  if (error) return { error: humanize(error.message), ok: false }

  revalidatePath('/kategori')
  revalidatePath('/transaksi')
  revalidatePath('/dashboard')
  return { error: null, ok: true }
}
