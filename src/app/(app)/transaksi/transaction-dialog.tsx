'use client'

import { useActionState, useEffect, useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { todayInJakarta } from '@/lib/format'
import type { Category, Member, Transaction } from '@/lib/types'
import { saveTransaction } from './actions'
import { IDLE, type ActionState } from '@/lib/action-state'
import { MemberPicker } from './member-picker'
import styles from './transaksi.module.css'

/**
 * Form tambah dan ubah transaksi.
 *
 * Dipakai bersama oleh tombol "Tambah transaksi" di kepala halaman dan tombol
 * ubah di setiap baris tabel, sehingga aturan validasi dan tata letaknya tidak
 * mungkin melenceng di antara keduanya.
 */
export function TransactionDialog({
  open,
  transaction,
  members,
  categories,
  onClose,
}: {
  open: boolean
  transaction: Transaction | null
  members: Member[]
  categories: Category[]
  onClose: () => void
}) {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    saveTransaction,
    IDLE,
  )
  // Nilai awal saja. Pemanggil memberi key yang berubah setiap dialog dibuka,
  // sehingga komponen ini terpasang ulang dan jenisnya kembali mengikuti baris
  // yang sedang diedit — tanpa perlu menyetel state dari dalam efek.
  const [type, setType] = useState<'pemasukan' | 'pengeluaran'>(transaction?.type ?? 'pemasukan')

  useEffect(() => {
    if (state.ok) onClose()
  }, [state.ok, onClose])

  const visibleCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.type === type && (c.is_active || c.id === transaction?.category_id),
      ),
    [categories, type, transaction?.category_id],
  )

  const selectableMembers = useMemo(
    () => members.filter((m) => m.status === 'Aktif' || m.id === transaction?.member_id),
    [members, transaction?.member_id],
  )

  return (
    <Modal
      open={open}
      title={transaction ? `Ubah ${transaction.code}` : 'Tambah transaksi'}
      subtitle={
        transaction
          ? 'Perubahan tercatat di jejak audit beserta nilai sebelum dan sesudahnya.'
          : 'Kode transaksi dibuat otomatis melanjutkan nomor terakhir.'
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose} disabled={isPending}>
            Batal
          </button>
          {/* form="tx-form" menyambungkan tombol di footer modal ke form di
              dalam badannya, tanpa perlu tombol kirim kedua yang disembunyikan. */}
          <button className="btn btn-primary" type="submit" form="tx-form" disabled={isPending}>
            {isPending ? <LoaderCircle size={16} className="spin" /> : null}
            {isPending ? 'Menyimpan…' : transaction ? 'Simpan perubahan' : 'Simpan'}
          </button>
        </>
      }
    >
      <form id="tx-form" action={formAction} className={styles.form}>
        {transaction ? <input type="hidden" name="id" value={transaction.id} /> : null}

        {state.error ? (
          <p className={styles.formError} role="alert">
            <TriangleAlert size={15} />
            {state.error}
          </p>
        ) : null}

        <div className="field">
          <span className="field-label">Jenis</span>
          {/* Pola segmented dari design system: yang aktif berupa pil putih di
              atas alas netral, wadahnya bergaris 1px seperti field lain. Warna
              hijau dan merah tetap ada, tetapi hanya pada ikonnya — di sanalah
              ia berarti arah uang, bukan sekadar penanda mana yang terpilih. */}
          <div className="segmented">
            <label className={`segmented-item ${type === 'pemasukan' ? 'active' : ''}`}>
              <input
                type="radio"
                name="type"
                value="pemasukan"
                checked={type === 'pemasukan'}
                onChange={() => setType('pemasukan')}
                className="sr-only"
              />
              <ArrowDownLeft
                size={15}
                color={type === 'pemasukan' ? 'var(--in)' : 'currentColor'}
              />
              Pemasukan
            </label>
            <label className={`segmented-item ${type === 'pengeluaran' ? 'active' : ''}`}>
              <input
                type="radio"
                name="type"
                value="pengeluaran"
                checked={type === 'pengeluaran'}
                onChange={() => setType('pengeluaran')}
                className="sr-only"
              />
              <ArrowUpRight
                size={15}
                color={type === 'pengeluaran' ? 'var(--out)' : 'currentColor'}
              />
              Pengeluaran
            </label>
          </div>
        </div>

        <div className={styles.formRow}>
          <div className="field">
            <label className="field-label" htmlFor="occurred_on">
              Tanggal transaksi
            </label>
            <input
              id="occurred_on"
              name="occurred_on"
              type="date"
              className="input"
              defaultValue={transaction?.occurred_on ?? todayInJakarta()}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="period_month">
              Periode
            </label>
            <input
              id="period_month"
              name="period_month"
              type="month"
              className="input"
              defaultValue={(transaction?.period_month ?? todayInJakarta()).slice(0, 7)}
              required
            />
            <span className="field-hint">Bulan yang dibayar, bukan tanggal setornya.</span>
          </div>
        </div>

        {type === 'pemasukan' ? (
          <div className="field">
            <span className="field-label">Anggota</span>
            <MemberPicker
              members={selectableMembers}
              name="member_id"
              defaultValue={transaction?.member_id}
            />
          </div>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="category_id">
            Kategori
          </label>
          <select
            id="category_id"
            name="category_id"
            className="select"
            defaultValue={transaction?.category_id ?? ''}
            // key mengikutkan jenis: berganti jenis membuat React memasang
            // ulang select ini, sehingga kategori jenis lama tidak tertinggal
            // sebagai nilai terpilih yang tak terlihat.
            key={`cat-${type}-${transaction?.id ?? 'baru'}`}
            required
          >
            <option value="">Pilih kategori</option>
            {visibleCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {visibleCategories.length === 0 ? (
            <span className="field-error">
              Belum ada kategori {type}. Tambahkan lebih dulu di halaman Kategori.
            </span>
          ) : null}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="amount">
            Nominal
          </label>
          <div className="money-group">
            <span className="money-prefix">Rp</span>
            <input
              id="amount"
              name="amount"
              className="input"
              type="text"
              inputMode="numeric"
              placeholder="15.000"
              defaultValue={transaction ? String(Number(transaction.amount)) : ''}
              required
            />
          </div>
          <span className="field-hint">Boleh ditulis 15000 atau 15.000.</span>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="note">
            Keterangan
          </label>
          <input
            id="note"
            name="note"
            className="input"
            type="text"
            placeholder="Contoh: Bulan April"
            defaultValue={transaction?.note ?? ''}
            maxLength={500}
          />
        </div>
      </form>
    </Modal>
  )
}
