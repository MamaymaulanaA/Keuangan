'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Position } from '@/lib/types'
import { MemberDialog } from './member-dialog'

export function AddMemberButton({ positions }: { positions: Position[] }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>
        <Plus size={16} />
        Tambah anggota
      </button>

      <MemberDialog
        open={open}
        member={null}
        positions={positions}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
