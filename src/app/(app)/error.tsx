'use client'

import { useEffect } from 'react'
import { RotateCw, TriangleAlert } from 'lucide-react'

/**
 * Batas galat untuk seluruh halaman aplikasi.
 *
 * Pesan mentahnya sengaja tetap ditampilkan: ini alat internal untuk pengurus
 * kas, dan mengetahui query mana yang gagal jauh lebih menolong daripada
 * kalimat sopan yang tidak bisa ditindaklanjuti.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="page">
      <section className="card">
        <div className="card-header">
          <h2>
            <span className="icon-chip tone-err">
              <TriangleAlert size={16} />
            </span>
            Data gagal dimuat
          </h2>
        </div>
        <div className="card-body" style={{ display: 'grid', gap: 'var(--sp-4)', justifyItems: 'start' }}>
          <p className="text-caption">{error.message}</p>
          <button className="btn btn-secondary" type="button" onClick={reset}>
            <RotateCw size={16} />
            Coba lagi
          </button>
        </div>
      </section>
    </div>
  )
}
