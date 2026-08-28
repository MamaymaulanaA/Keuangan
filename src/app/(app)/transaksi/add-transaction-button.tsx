'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Category, Member } from '@/lib/types'
import { TransactionDialog } from './transaction-dialog'

export function AddTransactionButton({
  members,
  categories,
}: {
  members: Member[]
  categories: Category[]
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>
        <Plus size={16} />
        Tambah transaksi
      </button>

      <TransactionDialog
        key={open ? 'terbuka' : 'tertutup'}
        open={open}
        transaction={null}
        members={members}
        categories={categories}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
