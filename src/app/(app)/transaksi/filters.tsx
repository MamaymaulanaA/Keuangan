'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { Search, X } from 'lucide-react'
import { MONTHS } from '@/lib/format'
import type { Category } from '@/lib/types'
import styles from './transaksi.module.css'

/**
 * Filter berupa form GET biasa.
 *
 * Seluruh keadaan filter hidup di URL, bukan di state komponen: hasil
 * penyaringan bisa dibagikan sebagai tautan, tombol kembali browser bekerja
 * seperti yang diharapkan, dan halaman tetap berfungsi walau JavaScript gagal
 * dimuat. Yang ditambahkan JavaScript hanya kenyamanan — dropdown mengirim
 * form sendiri tanpa perlu menekan tombol.
 */
export function TransactionFilters({
  categories,
  years,
  current,
}: {
  categories: Category[]
  years: string[]
  current: {
    q?: string
    type?: string
    categoryId?: string
    month?: string
    year?: string
    archived?: string
  }
}) {
  const formRef = useRef<HTMLFormElement>(null)

  const submit = () => formRef.current?.requestSubmit()
  const hasFilter = Boolean(
    current.q || current.type || current.categoryId || current.month || current.year || current.archived,
  )

  return (
    <>
      <form ref={formRef} className={styles.filters} action="/transaksi" method="get">
        <div className="field">
          <label className="field-label" htmlFor="q">
            Cari
          </label>
          <div className="input-group">
            <Search className="input-icon" size={16} />
            <input
              id="q"
              name="q"
              className="input"
              type="search"
              placeholder="Kode, keterangan, atau nama anggota"
              defaultValue={current.q ?? ''}
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="type">
            Jenis
          </label>
          <select
            id="type"
            name="type"
            className="select"
            defaultValue={current.type ?? ''}
            onChange={submit}
          >
            <option value="">Semua</option>
            <option value="pemasukan">Pemasukan</option>
            <option value="pengeluaran">Pengeluaran</option>
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="year">
            Tahun
          </label>
          <select
            id="year"
            name="year"
            className="select"
            defaultValue={current.year ?? ''}
            onChange={submit}
          >
            <option value="">Semua</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="month">
            Bulan
          </label>
          <select
            id="month"
            name="month"
            className="select"
            defaultValue={current.month ?? ''}
            onChange={submit}
          >
            <option value="">Semua</option>
            {MONTHS.map((name, i) => (
              <option key={name} value={String(i + 1).padStart(2, '0')}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterActions}>
          <button className="btn btn-secondary" type="submit">
            Terapkan
          </button>
          {hasFilter ? (
            <Link className={styles.reset} href="/transaksi">
              <X size={15} />
              Reset
            </Link>
          ) : null}
        </div>

        {/* Kategori dan arsip disimpan sebagai field tersembunyi agar tidak
            hilang ketika filter lain dikirim ulang. */}
        <input type="hidden" name="kategori" value={current.categoryId ?? ''} />
        <input type="hidden" name="arsip" value={current.archived ?? ''} />
      </form>

      <div className={styles.activeFilters}>
        <span className="text-caption">Kategori:</span>
        <FilterChip href={hrefWith(current, { kategori: '' })} active={!current.categoryId}>
          Semua
        </FilterChip>
        {categories.map((c) => (
          <FilterChip
            key={c.id}
            href={hrefWith(current, { kategori: c.id })}
            active={current.categoryId === c.id}
          >
            {c.name}
          </FilterChip>
        ))}

        <span className="text-caption" style={{ marginLeft: 'auto' }}>
          <FilterChip
            href={hrefWith(current, { arsip: current.archived ? '' : '1' })}
            active={Boolean(current.archived)}
          >
            Tampilkan arsip
          </FilterChip>
        </span>
      </div>
    </>
  )
}

function FilterChip({
  href,
  active,
  children,
}: {
  href: string
  active: boolean
  children: React.ReactNode
}) {
  return (
    <Link className={`badge ${active ? 'tone-brand' : 'tone-neutral'}`} href={href}>
      {children}
    </Link>
  )
}

function hrefWith(
  current: Record<string, string | undefined>,
  patch: Record<string, string>,
): string {
  const q = new URLSearchParams()
  const merged: Record<string, string | undefined> = {
    q: current.q,
    type: current.type,
    kategori: current.categoryId,
    month: current.month,
    year: current.year,
    arsip: current.archived,
    ...patch,
  }
  for (const [k, v] of Object.entries(merged)) {
    if (v) q.set(k, v)
  }
  const qs = q.toString()
  return qs ? `/transaksi?${qs}` : '/transaksi'
}
