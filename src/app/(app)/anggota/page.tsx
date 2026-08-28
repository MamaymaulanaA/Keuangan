import type { Metadata } from 'next'
import { formatNumber } from '@/lib/format'
import { requireProfile } from '@/lib/session'
import { getMemberContributions, getMembers, getPositions } from '@/lib/queries'
import type { MemberStatus } from '@/lib/types'
import { AddMemberButton } from './add-member-button'
import { MemberFilters } from './filters'
import { MemberManager } from './member-manager'

export const metadata: Metadata = { title: 'Anggota' }

export default async function AnggotaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>
}) {
  const sp = await searchParams
  const status: MemberStatus | undefined =
    sp.status === 'Aktif' || sp.status === 'Nonaktif' ? sp.status : undefined
  // Profil diminta bersamaan dengan datanya; ia hanya menentukan apakah tombol
  // ubah ditampilkan, bukan data mana yang diambil.
  const [profile, members, positions, contributions] = await Promise.all([
    requireProfile(),
    getMembers({ q: sp.q?.trim() || undefined, status }),
    getPositions(),
    getMemberContributions(),
  ])

  const active = members.filter((m) => m.status === 'Aktif').length
  const filtered = Boolean(sp.q?.trim() || status)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Anggota</h1>
          <p className="text-caption">
            {filtered
              ? `${formatNumber(members.length)} anggota sesuai pencarian`
              : `${formatNumber(members.length)} terdaftar · ${formatNumber(active)} aktif`}
          </p>
        </div>

        {profile.role === 'admin' ? <AddMemberButton positions={positions} /> : null}
      </div>

      <MemberManager
        filters={<MemberFilters current={{ q: sp.q, status: sp.status }} />}
        members={members}
        positions={positions}
        contributions={contributions}
        canEdit={profile.role === 'admin'}
      />
    </div>
  )
}
