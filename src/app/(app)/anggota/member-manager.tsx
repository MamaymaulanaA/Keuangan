'use client'

import { useState, useTransition } from 'react'
import { LoaderCircle, Pencil, Trash2, TriangleAlert } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { EmptyState } from '@/components/ui/empty-state'
import { formatDate, formatIDR, formatNumber } from '@/lib/format'
import { MemberAvatar } from '@/components/ui/member-avatar'
import type { Member, MemberContribution, Position } from '@/lib/types'
import { removeMember } from './actions'
import { MemberDialog } from './member-dialog'
import styles from './anggota.module.css'

type Row = Member & { contribution?: MemberContribution }

export function MemberManager({
  members,
  positions,
  contributions,
  canEdit,
  filters,
}: {
  members: Member[]
  positions: Position[]
  contributions: MemberContribution[]
  canEdit: boolean
  /** Baris saringan dirender di halaman lalu dititipkan ke sini, supaya ia
   *  berada di dalam kartu yang sama dengan tabelnya — seperti di Transaksi. */
  filters?: React.ReactNode
}) {
  const [editing, setEditing] = useState<Member | null>(null)
  const [confirming, setConfirming] = useState<Member | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const byMember = new Map(contributions.map((c) => [c.member_id, c]))
  const rows: Row[] = members.map((m) => ({ ...m, contribution: byMember.get(m.id) }))

  function confirmDelete() {
    if (!confirming) return
    setRowError(null)
    startTransition(async () => {
      const result = await removeMember(confirming.id)
      if (result.error) setRowError(result.error)
      else setConfirming(null)
    })
  }

  return (
    <>
      <section className="card">
        {filters}

        {rowError ? (
          <p className={styles.rowError} role="alert">
            <TriangleAlert size={15} />
            {rowError}
          </p>
        ) : null}

        {rows.length === 0 ? (
          <EmptyState
            title="Tidak ada anggota yang cocok"
            description="Ubah kata kunci atau status untuk melihat anggota lain."
          />
        ) : (
          <div className="table-wrap as-cards">
            <table className="table">
              <thead>
                <tr>
                  <th>Anggota</th>
                  <th>Jabatan</th>
                  <th>No. HP</th>
                  <th>Bergabung</th>
                  <th>Status</th>
                  <th className="cell-num">Total iuran</th>
                  <th className="cell-num">Setoran</th>
                  {canEdit ? <th aria-label="Aksi" /> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td className="cell-strong">
                      <span className={styles.person}>
                        <MemberAvatar seed={m.code} name={m.full_name} size={32} />
                        <span className={styles.personText}>
                          <span>{m.full_name}</span>
                          <span className="text-caption">{m.code}</span>
                        </span>
                      </span>
                    </td>
                    <td data-label="Jabatan">{m.positions?.name ?? '—'}</td>
                    <td data-label="No. HP">{m.phone ?? <span className="text-muted">—</span>}</td>
                    <td data-label="Bergabung">{formatDate(m.joined_on)}</td>
                    <td data-label="Status">
                      <span className={`badge ${m.status === 'Aktif' ? 'tone-in' : 'tone-neutral'}`}>
                        <span className="badge-dot" />
                        {m.status}
                      </span>
                    </td>
                    <td data-label="Total iuran" className="cell-num">
                      {formatIDR(m.contribution?.total ?? 0)}
                    </td>
                    <td data-label="Setoran" className="cell-num">
                      {formatNumber(m.contribution?.tx_count ?? 0)}
                    </td>
                    {canEdit ? (
                      <td>
                        <div className="cell-actions">
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            type="button"
                            aria-label={`Ubah ${m.full_name}`}
                            onClick={() => setEditing(m)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            type="button"
                            aria-label={`Hapus ${m.full_name}`}
                            onClick={() => setConfirming(m)}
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
        )}
      </section>

      <MemberDialog
        key={editing?.id ?? 'idle'}
        open={editing !== null}
        member={editing}
        positions={positions}
        onClose={() => setEditing(null)}
      />

      <Modal
        open={confirming !== null}
        title="Hapus anggota?"
        subtitle={confirming ? `${confirming.full_name} · ${confirming.code}` : undefined}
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
          Anggota yang sudah punya transaksi tidak bisa dihapus — riwayat iurannya akan ikut
          hilang. Untuk anggota yang sudah tidak aktif, ubah statusnya menjadi Nonaktif.
        </p>
      </Modal>
    </>
  )
}
