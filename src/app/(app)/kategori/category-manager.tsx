'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { EmptyState } from '@/components/ui/empty-state'
import { formatIDR, formatNumber } from '@/lib/format'
import type { Category, CategoryBreakdown } from '@/lib/types'
import { IDLE, removeCategory, saveCategory, type ActionState } from './actions'
import styles from './kategori.module.css'

export function CategoryManager({
  categories,
  usage,
  canEdit,
}: {
  categories: Category[]
  usage: CategoryBreakdown[]
  canEdit: boolean
}) {
  const [editing, setEditing] = useState<Category | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirming, setConfirming] = useState<Category | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const byCategory = new Map(usage.map((u) => [u.category_id, u]))

  function confirmDelete() {
    if (!confirming) return
    setRowError(null)
    startTransition(async () => {
      const result = await removeCategory(confirming.id)
      if (result.error) setRowError(result.error)
      else setConfirming(null)
    })
  }

  return (
    <>
      {canEdit ? (
        <button className="btn btn-primary" type="button" onClick={() => setCreating(true)}>
          <Plus size={16} />
          Tambah kategori
        </button>
      ) : null}

      <section className="card">
        {rowError ? (
          <p className={styles.rowError} role="alert">
            <TriangleAlert size={15} />
            {rowError}
          </p>
        ) : null}

        {categories.length === 0 ? (
          <EmptyState title="Belum ada kategori" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Jenis</th>
                  <th>Status</th>
                  <th className="cell-num">Dipakai</th>
                  <th className="cell-num">Total</th>
                  {canEdit ? <th aria-label="Aksi" /> : null}
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => {
                  const used = byCategory.get(c.id)
                  return (
                    <tr key={c.id}>
                      <td className="cell-strong">{c.name}</td>
                      <td>
                        <span
                          className={`badge ${c.type === 'pemasukan' ? 'tone-in' : 'tone-out'}`}
                        >
                          {c.type === 'pemasukan' ? (
                            <ArrowDownLeft size={13} />
                          ) : (
                            <ArrowUpRight size={13} />
                          )}
                          {c.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${c.is_active ? 'tone-brand' : 'tone-neutral'}`}>
                          {c.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="cell-num">{formatNumber(used?.tx_count ?? 0)}</td>
                      <td className="cell-num">{formatIDR(used?.total ?? 0)}</td>
                      {canEdit ? (
                        <td>
                          <div className="cell-actions">
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              type="button"
                              aria-label={`Ubah ${c.name}`}
                              onClick={() => setEditing(c)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              type="button"
                              aria-label={`Hapus ${c.name}`}
                              onClick={() => setConfirming(c)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CategoryDialog
        open={creating || editing !== null}
        category={editing}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
      />

      <Modal
        open={confirming !== null}
        title="Hapus kategori?"
        subtitle={confirming?.name}
        size="sm"
        onClose={() => setConfirming(null)}
        footer={
          <>
            <button className="btn btn-secondary" type="button" onClick={() => setConfirming(null)}>
              Batal
            </button>
            <button className="btn btn-danger" type="button" disabled={pending} onClick={confirmDelete}>
              {pending ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}
              Hapus
            </button>
          </>
        }
      >
        <p>
          Kategori yang masih dipakai transaksi tidak bisa dihapus. Nonaktifkan saja bila hanya
          ingin menyembunyikannya dari form tambah transaksi.
        </p>
      </Modal>
    </>
  )
}

function CategoryDialog({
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
