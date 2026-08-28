'use client'

import Link from 'next/link'
import { X } from 'lucide-react'
import { MONTHS } from '@/lib/format'

/**
 * Pemilih periode laporan.
 *
 * Satu bentuk untuk tiga kebutuhan sekaligus: satu bulan (Dari dan Sampai diisi
 * bulan yang sama), rentang beberapa bulan, atau setahun penuh. Pintasan di
 * bawahnya hanya mengisikan kedua kolom itu — tidak ada mode tersembunyi yang
 * berperilaku beda, sehingga apa yang tampil selalu terbaca dari URL-nya dan
 * bisa dibagikan sebagai tautan.
 */
export function PeriodFilter({
  months,
  years,
  current,
}: {
  months: string[]
  years: string[]
  current: { from?: string; to?: string }
}) {
  const earliest = months.length > 0 ? months[months.length - 1] : undefined
  const latest = months[0]
  const active = Boolean(current.from || current.to)

  return (
    <>
      <form className="filter-bar filter-bar-3" action="/laporan" method="get">
        <div className="field">
          <label className="field-label" htmlFor="dari">
            Dari bulan
          </label>
          <input
            id="dari"
            name="dari"
            type="month"
            className="input"
            defaultValue={current.from ?? ''}
            min={earliest}
            max={latest}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="sampai">
            Sampai bulan
          </label>
          <input
            id="sampai"
            name="sampai"
            type="month"
            className="input"
            defaultValue={current.to ?? ''}
            min={earliest}
            max={latest}
          />
        </div>

        <div className="filter-actions">
          <button className="btn btn-secondary" type="submit">
            Terapkan
          </button>
          {active ? (
            <Link className="filter-reset" href="/laporan">
              <X size={15} />
              Reset
            </Link>
          ) : null}
        </div>
      </form>

      <div className="filter-chips">
        <span className="text-caption">Pintasan:</span>
        <Chip href="/laporan" active={!active}>
          Seluruh periode
        </Chip>
        {latest ? (
          <Chip
            href={`/laporan?dari=${latest}&sampai=${latest}`}
            active={current.from === latest && current.to === latest}
          >
            {monthLabel(latest)}
          </Chip>
        ) : null}
        {years.map((y) => (
          <Chip
            key={y}
            href={`/laporan?dari=${y}-01&sampai=${y}-12`}
            active={current.from === `${y}-01` && current.to === `${y}-12`}
          >
            Tahun {y}
          </Chip>
        ))}
      </div>
    </>
  )
}

function Chip({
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

function monthLabel(value: string): string {
  const [y, m] = value.split('-')
  return `${MONTHS[Number(m) - 1] ?? m} ${y}`
}
