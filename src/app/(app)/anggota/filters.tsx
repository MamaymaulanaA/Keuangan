'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { Search, X } from 'lucide-react'

/**
 * Pencarian anggota.
 *
 * Bentuknya sama persis dengan saringan di halaman Transaksi — form GET, gaya
 * .filter-bar yang sama, perilaku yang sama — sehingga berpindah antar halaman
 * tidak terasa seperti berpindah aplikasi.
 *
 * Penyaringannya dikerjakan Postgres, bukan menyaring array di browser: dengan
 * begitu ia tetap benar ketika anggotanya bertambah banyak, dan hasilnya bisa
 * dibagikan sebagai tautan.
 */
export function MemberFilters({
  current,
}: {
  current: { q?: string; status?: string }
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const hasFilter = Boolean(current.q || current.status)

  return (
    <form
      ref={formRef}
      className="filter-bar filter-bar-3"
      action="/anggota"
      method="get"
    >
      <div className="field">
        <label className="field-label" htmlFor="q">
          Cari anggota
        </label>
        <div className="input-group">
          <Search className="input-icon" size={16} />
          <input
            id="q"
            name="q"
            className="input"
            type="search"
            placeholder="Nama, kode, atau nomor HP"
            defaultValue={current.q ?? ''}
          />
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="status">
          Status
        </label>
        <select
          id="status"
          name="status"
          className="select"
          defaultValue={current.status ?? ''}
          onChange={() => formRef.current?.requestSubmit()}
        >
          <option value="">Semua</option>
          <option value="Aktif">Aktif</option>
          <option value="Nonaktif">Nonaktif</option>
        </select>
      </div>

      <div className="filter-actions">
        <button className="btn btn-secondary" type="submit">
          Terapkan
        </button>
        {hasFilter ? (
          <Link className="filter-reset" href="/anggota">
            <X size={15} />
            Reset
          </Link>
        ) : null}
      </div>
    </form>
  )
}
