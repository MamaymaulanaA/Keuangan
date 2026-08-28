'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { CategoryDialog } from './category-dialog'

export function AddCategoryButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>
        <Plus size={16} />
        Tambah kategori
      </button>

      <CategoryDialog
        key={open ? 'terbuka' : 'tertutup'}
        open={open}
        category={null}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
