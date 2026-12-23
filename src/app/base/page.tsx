import { Suspense } from 'react'
import type { Metadata } from 'next'
import type { BaseFilters } from '@/types'
import Header from '@/components/Header'
import FilterBar from '@/components/FilterBar'
import BaseGrid from '@/components/BaseGrid'
import BaseGridSkeleton from '@/components/BaseGridSkeleton'
import { Search, Shield } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Base | VietNamOnline - COC Esports Clan',
  description: 'Thư viện Base Layout Clash of Clans',
}

interface BasePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function BasePage({ searchParams }: BasePageProps) {
  const params = await searchParams

  const search = typeof params.search === 'string' ? params.search : undefined
  const townhall = typeof params.townhall === 'string' ? params.townhall : undefined
  const base_type = typeof params.base_type === 'string' ? params.base_type : undefined

  const hasFilters = Boolean(search || townhall || base_type)
  const filters: BaseFilters = { search, townhall, base_type }

  return (
    <div className="min-h-screen bg-[#141210]">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-8 rounded-2xl border border-stone-750 bg-gradient-to-b from-[#1a1612] to-[#161310] p-6 shadow-xl shadow-black/20">
          <FilterBar />
        </div>

        {hasFilters ? (
          <Suspense fallback={<BaseGridSkeleton />}>
            <BaseGrid filters={filters} />
          </Suspense>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-stone-750 bg-stone-900/50">
              <Search className="h-7 w-7 text-stone-500" />
            </div>
            <h2 className="mb-1.5 text-lg font-semibold text-stone-300">
              Thư viện Base Layout
            </h2>
            <p className="max-w-md text-sm text-stone-500">
              Chọn nhanh Loại Base, cấp Town Hall hoặc nhập tên ở bộ lọc bên trên để tìm kiếm base.
            </p>
          </div>
        )}
      </main>

      <footer className="border-t border-stone-750 py-8 text-center text-xs text-stone-600">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-2 flex items-center justify-center gap-2">
            <Shield className="h-4 w-4 text-gold-600" />
            <span className="font-semibold text-gold-500">VietNamOnline</span>
          </div>
          <p>© {new Date().getFullYear()} – Không liên kết với Supercell</p>
          <p className="mt-1">Clash of Clans là thương hiệu của Supercell Oy.</p>
        </div>
      </footer>
    </div>
  )
}
