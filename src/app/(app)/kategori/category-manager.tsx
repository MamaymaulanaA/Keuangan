'use client'

import { useState, useTransition } from 'react'
import { ArrowDownLeft, ArrowUpRight, LoaderCircle, Pencil, Trash2, TriangleAlert } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { EmptyState } from '@/components/ui/empty-state'
import { formatIDR, formatNumber } from '@/lib/format'
import type { Category, CategoryBreakdown } from '@/lib/types'
import { removeCategory } from './actions'
import { CategoryDialog } from './category-dialog'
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
          <div className="table-wrap as-cards">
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
                      <td data-label="Jenis">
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
                      <td data-label="Status">
                        <span className={`badge ${c.is_active ? 'tone-brand' : 'tone-neutral'}`}>
                          {c.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td data-label="Dipakai" className="cell-num">
                        {formatNumber(used?.tx_count ?? 0)}
                      </td>
                      <td data-label="Total" className="cell-num">{formatIDR(used?.total ?? 0)}</td>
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
        key={editing?.id ?? 'idle'}
        open={editing !== null}
        category={editing}
        onClose={() => setEditing(null)}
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
