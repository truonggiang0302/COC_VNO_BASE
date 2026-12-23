import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { BaseFilters } from '@/types'
import { fetchClanData } from '@/lib/coc'
import Header from '@/components/Header'
import FilterBar from '@/components/FilterBar'
import BaseGrid from '@/components/BaseGrid'
import BaseGridSkeleton from '@/components/BaseGridSkeleton'
import { ArrowRight, Crown, Flame, Search, Shield, Users } from 'lucide-react'

interface HomePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams

  const search = typeof params.search === 'string' ? params.search : undefined
  const townhall = typeof params.townhall === 'string' ? params.townhall : undefined
  const base_type = typeof params.base_type === 'string' ? params.base_type : undefined

  const hasFilters = Boolean(search || townhall || base_type)
  const filters: BaseFilters = { search, townhall, base_type }

  const { clan } = await fetchClanData()

  return (
    <div className="min-h-screen bg-[#141210]">
      <Header />

      {/* Hero Section (gọn, hiện đại) */}
      <section className="relative overflow-hidden border-b border-stone-750 bg-gradient-to-b from-[#1e1810] via-[#181410] to-[#141210]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-24 -top-24 h-56 w-56 rounded-full border border-gold-800/15" />
          <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full border border-gold-800/15" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:py-12">
          <div className="flex flex-col items-center justify-between gap-6 lg:flex-row">
            <div className="flex flex-col items-center text-center lg:flex-row lg:items-center lg:gap-6 lg:text-left">
              <div className="relative h-24 w-44 shrink-0 sm:h-28 sm:w-52">
                <Image
                  src="/logo_vno.png"
                  alt="VNO Logo"
                  fill
                  sizes="(max-width: 640px) 176px, 208px"
                  className="object-contain drop-shadow-2xl"
                  priority
                />
              </div>
              <div>
                <h1 className="gold-shimmer font-display text-2xl font-black tracking-wide sm:text-3xl">
                  {clan?.name || 'VietNamOnline'}
                </h1>
                <p className="mt-1.5 max-w-xl text-sm text-stone-400">
                  Cổng thông tin Clan Clash of Clans — Thư viện Base War/Legend, thông tin thành viên, CWL và Đấu tổ đội.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5 lg:justify-start">
                  <Link
                    href="/about"
                    className="btn-gold inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold sm:text-sm"
                  >
                    Thông tin Clan & Thành viên
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/lucky-number"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900/70 px-4 py-2 text-xs font-semibold text-stone-200 transition-colors hover:border-gold-700 hover:text-gold-400 sm:text-sm"
                  >
                    Giải đấu CWL
                  </Link>
                </div>
              </div>
            </div>

            {/* 4 chỉ số nổi bật của Clan */}
            <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:w-auto lg:min-w-[420px] lg:grid-cols-2">
              <div className="stone-card flex items-center gap-3 rounded-xl px-4 py-3">
                <Shield className="h-5 w-5 shrink-0 text-gold-400" />
                <div>
                  <div className="text-lg font-black leading-none text-stone-100">
                    {clan ? `Lv.${clan.clanLevel}` : '—'}
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">Cấp Clan</div>
                </div>
              </div>
              <div className="stone-card flex items-center gap-3 rounded-xl px-4 py-3">
                <Users className="h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-lg font-black leading-none text-stone-100">
                    {clan ? `${clan.members}/50` : '—'}
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">Thành viên</div>
                </div>
              </div>
              <div className="stone-card flex items-center gap-3 rounded-xl px-4 py-3">
                <Crown className="h-5 w-5 shrink-0 text-cyan-400" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-black leading-none text-stone-100">
                    {clan?.warLeague?.name?.replace(' League', '') || '—'}
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">Bậc CWL</div>
                </div>
              </div>
              <div className="stone-card flex items-center gap-3 rounded-xl px-4 py-3">
                <Flame className="h-5 w-5 shrink-0 text-orange-400" />
                <div>
                  <div className="text-lg font-black leading-none text-stone-100">
                    {clan?.warWinStreak ?? '—'}
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">Chuỗi thắng War</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: Thư viện Base */}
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
