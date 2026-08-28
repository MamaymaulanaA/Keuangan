import type { Metadata } from 'next'
import { formatNumber } from '@/lib/format'
import { requireProfile } from '@/lib/session'
import { getCategories, getCategoryBreakdown } from '@/lib/queries'
import { AddCategoryButton } from './add-category-button'
import { CategoryManager } from './category-manager'

export const metadata: Metadata = { title: 'Kategori' }

export default async function KategoriPage() {
  const [profile, categories, usage] = await Promise.all([
    requireProfile(),
    getCategories(),
    getCategoryBreakdown(),
  ])

  const income = categories.filter((c) => c.type === 'pemasukan').length
  const expense = categories.length - income

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Kategori</h1>
          <p className="text-caption">
            {formatNumber(income)} kategori pemasukan · {formatNumber(expense)} pengeluaran
          </p>
        </div>

        {profile.role === 'admin' ? <AddCategoryButton /> : null}
      </div>

      <CategoryManager
        categories={categories}
        usage={usage}
        canEdit={profile.role === 'admin'}
      />
    </div>
  )
}
