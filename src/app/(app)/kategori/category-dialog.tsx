'use client'

import { useActionState, useEffect } from 'react'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import type { Category } from '@/lib/types'
import { saveCategory } from './actions'
import { IDLE, type ActionState } from '@/lib/action-state'
import styles from './kategori.module.css'

/**
 * Form tambah dan ubah kategori, dipakai bersama oleh tombol di kepala halaman
 * dan tombol ubah di setiap baris tabel — sama seperti pola pada Anggota dan
 * Transaksi, sehingga ketiganya berperilaku persis serupa.
 */
export function CategoryDialog({
  open,
  category,
  onClose,
}: {
  open: boolean
  category: Category | null
  onClose: () => void
}) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(saveCategory, IDLE)

  useEffect(() => {
    if (state.ok) onClose()
  }, [state.ok, onClose])

  return (
    <Modal
      open={open}
      title={category ? `Ubah ${category.name}` : 'Tambah kategori'}
      subtitle={
        category
          ? 'Jenis kategori tidak bisa diubah karena transaksi lama sudah terikat padanya.'
          : undefined
      }
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose} disabled={isPending}>
            Batal
          </button>
          <button className="btn btn-primary" type="submit" form="cat-form" disabled={isPending}>
            {isPending ? <LoaderCircle size={16} className="spin" /> : null}
            {isPending ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <form id="cat-form" action={formAction} className={styles.form} key={category?.id ?? 'baru'}>
        {category ? <input type="hidden" name="id" value={category.id} /> : null}

        {state.error ? (
          <p className={styles.rowError} role="alert">
            <TriangleAlert size={15} />
            {state.error}
          </p>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="name">
            Nama kategori
          </label>
          <input
            id="name"
            name="name"
            className="input"
            type="text"
            defaultValue={category?.name ?? ''}
            placeholder="Contoh: Iuran Bulanan"
            required
            maxLength={80}
          />
        </div>

        {category ? (
          <label className={styles.check}>
            <input type="checkbox" name="is_active" defaultChecked={category.is_active} />
            <span>
              Aktif
              <span className="field-hint">
                Kategori nonaktif tetap tampil di transaksi lama, tetapi tidak bisa dipilih lagi.
              </span>
            </span>
          </label>
        ) : (
          <div className="field">
            <label className="field-label" htmlFor="type">
              Jenis
            </label>
            <select id="type" name="type" className="select" defaultValue="pemasukan" required>
              <option value="pemasukan">Pemasukan</option>
              <option value="pengeluaran">Pengeluaran</option>
            </select>
          </div>
        )}
      </form>
    </Modal>
  )
}
