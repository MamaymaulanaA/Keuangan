'use client'

import { useRef } from 'react'

/**
 * Pilihan tahun berupa form GET.
 *
 * Tahun yang dipilih tersimpan di URL, sehingga laporan sebuah tahun bisa
 * dibagikan sebagai tautan. JavaScript hanya menambah kenyamanan — mengirim
 * form begitu pilihan berubah; tanpa JavaScript, tombol Terapkan tetap ada.
 */
export function YearFilter({ years, value }: { years: string[]; value?: string }) {
  const formRef = useRef<HTMLFormElement>(null)

  return (
    <form ref={formRef} className="field" action="/laporan" method="get">
      <label className="field-label" htmlFor="tahun">
        Tahun
      </label>
      <select
        id="tahun"
        name="tahun"
        className="select"
        defaultValue={value ?? ''}
        onChange={() => formRef.current?.requestSubmit()}
      >
        <option value="">Seluruh periode</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <noscript>
        <button className="btn btn-secondary" type="submit">
          Terapkan
        </button>
      </noscript>
    </form>
  )
}
