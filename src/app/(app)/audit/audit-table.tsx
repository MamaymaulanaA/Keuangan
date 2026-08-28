'use client'

import { useState } from 'react'
import { Eye } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { EmptyState } from '@/components/ui/empty-state'
import { formatDateTime } from '@/lib/format'
import { MemberAvatar } from '@/components/ui/member-avatar'
import type { AuditLog } from '@/lib/types'
import styles from './audit.module.css'

const ACTION_LABEL: Record<string, { text: string; tone: string }> = {
  create: { text: 'Tambah', tone: 'tone-in' },
  update: { text: 'Ubah', tone: 'tone-info' },
  delete: { text: 'Hapus', tone: 'tone-err' },
  archive: { text: 'Arsipkan', tone: 'tone-warn' },
  restore: { text: 'Pulihkan', tone: 'tone-brand' },
}

const ENTITY_LABEL: Record<string, string> = {
  transactions: 'Transaksi',
  members: 'Anggota',
  categories: 'Kategori',
}

/** Kolom teknis yang tidak menolong siapa pun saat membaca jejak audit. */
const HIDDEN_FIELDS = new Set(['id', 'created_at', 'updated_at', 'recorded_by'])

export function AuditTable({ rows }: { rows: AuditLog[] }) {
  const [detail, setDetail] = useState<AuditLog | null>(null)

  if (rows.length === 0) {
    return (
      <EmptyState
        title="Belum ada perubahan tercatat"
        description="Setiap penambahan, perubahan, dan penghapusan data keuangan akan muncul di sini."
      />
    )
  }

  return (
    <>
      <div className="table-wrap as-cards">
        <table className="table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Aksi</th>
              <th>Objek</th>
              <th>Oleh</th>
              <th aria-label="Rincian" />
            </tr>
          </thead>
          <tbody>
            {rows.map((log) => {
              const action = ACTION_LABEL[log.action] ?? { text: log.action, tone: 'tone-neutral' }
              const subject = describe(log)
              return (
                <tr key={log.id}>
                  <td className="cell-strong">{formatDateTime(log.created_at)}</td>
                  <td data-label="Aksi">
                    <span className={`badge ${action.tone}`}>{action.text}</span>
                  </td>
                  <td data-label="Objek">
                    {ENTITY_LABEL[log.entity] ?? log.entity}
                    {subject ? <span className="text-muted"> · {subject}</span> : null}
                  </td>
                  <td data-label="Oleh">
                    <span className={styles.actor}>
                      <MemberAvatar seed={log.actor_name} name={log.actor_name} size={26} />
                      {log.actor_name}
                    </span>
                  </td>
                  <td>
                    <div className="cell-actions">
                      <button
                        className="btn btn-ghost btn-sm btn-icon"
                        type="button"
                        aria-label="Lihat rincian"
                        onClick={() => setDetail(log)}
                      >
                        <Eye size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={detail !== null}
        title={
          detail
            ? `${ACTION_LABEL[detail.action]?.text ?? detail.action} ${
                ENTITY_LABEL[detail.entity] ?? detail.entity
              }`
            : ''
        }
        subtitle={
          detail ? `${formatDateTime(detail.created_at)} · oleh ${detail.actor_name}` : undefined
        }
        size="lg"
        onClose={() => setDetail(null)}
      >
        {detail ? <Diff log={detail} /> : null}
      </Modal>
    </>
  )
}

function Diff({ log }: { log: AuditLog }) {
  const before = log.before ?? {}
  const after = log.after ?? {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => !HIDDEN_FIELDS.has(k))
    .sort()

  return (
    <div className={styles.diff}>
      <div className={styles.diffPane}>
        <span className={styles.diffTitle}>Sebelum</span>
        <div className={styles.diffBody}>
          {log.before === null ? (
            <span className="text-muted">Data belum ada.</span>
          ) : (
            keys.map((k) => (
              <span key={k} className={styles.diffLine}>
                <span className={styles.diffKey}>{k}</span>
                <span
                  className={`${styles.diffValue} ${
                    changed(before[k], after[k], log) ? styles.changed : ''
                  }`}
                >
                  {render(before[k])}
                </span>
              </span>
            ))
          )}
        </div>
      </div>

      <div className={styles.diffPane}>
        <span className={styles.diffTitle}>Sesudah</span>
        <div className={styles.diffBody}>
          {log.after === null ? (
            <span className="text-muted">Data dihapus.</span>
          ) : (
            keys.map((k) => (
              <span key={k} className={styles.diffLine}>
                <span className={styles.diffKey}>{k}</span>
                <span
                  className={`${styles.diffValue} ${
                    changed(before[k], after[k], log) ? styles.changed : ''
                  }`}
                >
                  {render(after[k])}
                </span>
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

/** Penandaan hanya masuk akal pada perubahan; tambah dan hapus tidak punya pasangan. */
function changed(a: unknown, b: unknown, log: AuditLog): boolean {
  if (log.before === null || log.after === null) return false
  return JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)
}

function render(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'ya' : 'tidak'
  return String(value)
}

/** Label singkat agar baris tabel bisa dikenali tanpa membuka rinciannya. */
function describe(log: AuditLog): string {
  const source = (log.after ?? log.before) as Record<string, unknown> | null
  if (!source) return ''
  return String(source.code ?? source.name ?? source.full_name ?? '')
}
