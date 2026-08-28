'use client'

import { useActionState, useEffect } from 'react'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { todayInJakarta } from '@/lib/format'
import type { Member, Position } from '@/lib/types'
import { saveMember } from './actions'
import { IDLE, type ActionState } from '@/lib/action-state'
import styles from './anggota.module.css'

/**
 * Form tambah dan ubah anggota, dipakai bersama oleh tombol di kepala halaman
 * dan tombol ubah di setiap baris tabel.
 */
export function MemberDialog({
  open,
  member,
  positions,
  onClose,
}: {
  open: boolean
  member: Member | null
  positions: Position[]
  onClose: () => void
}) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(saveMember, IDLE)

  useEffect(() => {
    if (state.ok) onClose()
  }, [state.ok, onClose])

  return (
    <Modal
      open={open}
      title={member ? `Ubah ${member.full_name}` : 'Tambah anggota'}
      subtitle={member ? member.code : 'Kode anggota dibuat otomatis melanjutkan nomor terakhir.'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose} disabled={isPending}>
            Batal
          </button>
          <button className="btn btn-primary" type="submit" form="member-form" disabled={isPending}>
            {isPending ? <LoaderCircle size={16} className="spin" /> : null}
            {isPending ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <form id="member-form" action={formAction} className={styles.form} key={member?.id ?? 'baru'}>
        {member ? <input type="hidden" name="id" value={member.id} /> : null}

        {state.error ? (
          <p className={styles.rowError} role="alert">
            <TriangleAlert size={15} />
            {state.error}
          </p>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="full_name">
            Nama lengkap
          </label>
          <input
            id="full_name"
            name="full_name"
            className="input"
            type="text"
            defaultValue={member?.full_name ?? ''}
            required
            maxLength={120}
          />
        </div>

        <div className={styles.formRow}>
          <div className="field">
            <label className="field-label" htmlFor="position_id">
              Jabatan
            </label>
            <select
              id="position_id"
              name="position_id"
              className="select"
              defaultValue={member?.position_id ?? ''}
              required
            >
              <option value="">Pilih jabatan</option>
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="status">
              Status
            </label>
            <select
              id="status"
              name="status"
              className="select"
              defaultValue={member?.status ?? 'Aktif'}
              required
            >
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
          </div>
        </div>

        <div className={styles.formRow}>
          <div className="field">
            <label className="field-label" htmlFor="phone">
              No. HP
            </label>
            <input
              id="phone"
              name="phone"
              className="input"
              type="tel"
              inputMode="tel"
              placeholder="08xxxxxxxxxx"
              defaultValue={member?.phone ?? ''}
              maxLength={24}
            />
            <span className="field-hint">Boleh dikosongkan.</span>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="joined_on">
              Tanggal bergabung
            </label>
            <input
              id="joined_on"
              name="joined_on"
              className="input"
              type="date"
              defaultValue={member?.joined_on ?? todayInJakarta()}
              required
            />
          </div>
        </div>
      </form>
    </Modal>
  )
}
