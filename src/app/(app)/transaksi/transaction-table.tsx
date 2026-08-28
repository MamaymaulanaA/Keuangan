'use client'

import { useState, useTransition } from 'react'
import {
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowUpRight,
  LoaderCircle,
  Pencil,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { EmptyState } from '@/components/ui/empty-state'
import { formatDate, formatIDR, formatMonth } from '@/lib/format'
import type { Category, Member, Transaction } from '@/lib/types'
import { removeTransaction, setArchived, type ActionState } from './actions'
import { TransactionDialog } from './transaction-dialog'
import styles from './transaksi.module.css'

export function TransactionTable({
  rows,
  members,
  categories,
  canEdit,
}: {
  rows: Transaction[]
  members: Member[]
  categories: Category[]
  canEdit: boolean
}) {
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [confirming, setConfirming] = useState<Transaction | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function runRowAction(action: () => Promise<ActionState>) {
    setRowError(null)
    startTransition(async () => {
      const result = await action()
      if (result.error) setRowError(result.error)
      else setConfirming(null)
    })
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title="Tidak ada transaksi yang cocok"
        description="Ubah kata kunci atau filter untuk melihat catatan lain."
      />
    )
  }

  return (
    <>
      {rowError ? (
        <p className={styles.rowError} role="alert">
          <TriangleAlert size={15} />
          {rowError}
        </p>
      ) : null}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Tanggal</th>
              <th>Periode</th>
              <th>Anggota</th>
              <th>Kategori</th>
              <th>Keterangan</th>
              <th className="cell-num">Nominal</th>
              {canEdit ? <th aria-label="Aksi" /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className={t.archived_at ? 'is-archived' : undefined}>
                <td className="cell-strong">
                  <span className={styles.codeCell}>
                    <span
                      className={`icon-chip icon-chip-sm ${
                        t.type === 'pemasukan' ? 'tone-in' : 'tone-out'
                      }`}
                    >
                      {t.type === 'pemasukan' ? (
                        <ArrowDownLeft size={14} />
                      ) : (
                        <ArrowUpRight size={14} />
                      )}
                    </span>
                    {t.code}
                  </span>
                </td>
                <td>{formatDate(t.occurred_on)}</td>
                <td>{formatMonth(t.period_month)}</td>
                <td>{t.members?.full_name ?? <span className="text-muted">—</span>}</td>
                <td>{t.categories?.name ?? '—'}</td>
                <td className={styles.noteCell}>
                  {t.note ?? <span className="text-muted">—</span>}
                  {t.archived_at ? <span className="badge tone-neutral">Diarsipkan</span> : null}
                </td>
                <td className={`cell-num ${t.type === 'pemasukan' ? 'amount-in' : 'amount-out'}`}>
                  {t.type === 'pemasukan' ? '+' : '−'} {formatIDR(t.amount)}
                </td>
                {canEdit ? (
                  <td>
                    <div className="cell-actions">
                      <button
                        className="btn btn-ghost btn-sm btn-icon"
                        type="button"
                        aria-label={`Ubah ${t.code}`}
                        onClick={() => setEditing(t)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm btn-icon"
                        type="button"
                        disabled={pending}
                        aria-label={t.archived_at ? `Pulihkan ${t.code}` : `Arsipkan ${t.code}`}
                        onClick={() => runRowAction(() => setArchived(t.id, !t.archived_at))}
                      >
                        {t.archived_at ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm btn-icon"
                        type="button"
                        aria-label={`Hapus ${t.code}`}
                        onClick={() => setConfirming(t)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TransactionDialog
        key={editing?.id ?? 'idle'}
        open={editing !== null}
        transaction={editing}
        members={members}
        categories={categories}
        onClose={() => setEditing(null)}
      />

      <Modal
        open={confirming !== null}
        title="Hapus transaksi?"
        subtitle={confirming ? `${confirming.code} · ${formatIDR(confirming.amount)}` : undefined}
        size="sm"
        onClose={() => setConfirming(null)}
        footer={
          <>
            <button className="btn btn-secondary" type="button" onClick={() => setConfirming(null)}>
              Batal
            </button>
            <button
              className="btn btn-danger"
              type="button"
              disabled={pending}
              onClick={() => confirming && runRowAction(() => removeTransaction(confirming.id))}
            >
              {pending ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}
              Hapus permanen
            </button>
          </>
        }
      >
        <p>
          Baris ini akan hilang dari seluruh laporan dan perhitungan saldo. Isinya tetap tersimpan
          di jejak audit, tetapi transaksinya sendiri tidak bisa dikembalikan.
        </p>
        <p className="text-caption" style={{ marginTop: 'var(--sp-3)' }}>
          Untuk mengeluarkannya dari laporan tanpa menghilangkan catatannya, pakai Arsipkan.
        </p>
      </Modal>
    </>
  )
}
