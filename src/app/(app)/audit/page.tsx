import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Pagination } from '@/components/ui/pagination'
import { formatNumber } from '@/lib/format'
import { requireProfile } from '@/lib/session'
import { getAuditLogs } from '@/lib/queries'
import { AuditTable } from './audit-table'

export const metadata: Metadata = { title: 'Jejak Audit' }

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const profile = await requireProfile()

  // Halaman ini tidak muncul di menu untuk non-admin, tetapi menyembunyikan
  // menu bukan pengaman. Ia ditutup juga di sini, dan RLS di Postgres menolak
  // membaca audit_logs untuk siapa pun selain admin — tiga lapis, karena
  // isinya memuat riwayat lengkap setiap perubahan uang.
  if (profile.role !== 'admin') notFound()

  const { page } = await searchParams
  const result = await getAuditLogs(Number(page) || 1, 25)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Jejak audit</h1>
          <p className="text-caption">
            {formatNumber(result.total)} perubahan tercatat · tanpa password maupun token
          </p>
        </div>
      </div>

      <section className="card">
        <AuditTable rows={result.rows} />
        <Pagination
          page={result.page}
          perPage={result.perPage}
          total={result.total}
          basePath="/audit"
          params={{}}
        />
      </section>
    </div>
  )
}
