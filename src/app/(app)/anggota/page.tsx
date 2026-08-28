import type { Metadata } from 'next'
import { formatNumber } from '@/lib/format'
import { requireProfile } from '@/lib/session'
import { getMemberContributions, getMembers, getPositions } from '@/lib/queries'
import { AddMemberButton } from './add-member-button'
import { MemberManager } from './member-manager'

export const metadata: Metadata = { title: 'Anggota' }

export default async function AnggotaPage() {
  // Profil diminta bersamaan dengan datanya; ia hanya menentukan apakah tombol
  // ubah ditampilkan, bukan data mana yang diambil.
  const [profile, members, positions, contributions] = await Promise.all([
    requireProfile(),
    getMembers(),
    getPositions(),
    getMemberContributions(),
  ])

  const active = members.filter((m) => m.status === 'Aktif').length

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Anggota</h1>
          <p className="text-caption">
            {formatNumber(members.length)} terdaftar · {formatNumber(active)} aktif
          </p>
        </div>

        {profile.role === 'admin' ? <AddMemberButton positions={positions} /> : null}
      </div>

      <MemberManager
        members={members}
        positions={positions}
        contributions={contributions}
        canEdit={profile.role === 'admin'}
      />
    </div>
  )
}
