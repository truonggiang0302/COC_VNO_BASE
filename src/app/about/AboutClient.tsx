'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  Crown,
  Flame,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Swords,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react'
import type { CocAccountOwner, CocClan, CocMember } from '@/lib/coc'
import { cn } from '@/lib/cn'

interface AboutClientProps {
  initialClan: CocClan | null
  initialUpdatedAt: string | null
  initialStale: boolean
  initialError: string | null
  initialOwners: CocAccountOwner[]
  canEdit: boolean
}

const ROLE_META: Record<CocMember['role'], { label: string; cls: string }> = {
  leader: {
    label: 'Thủ Lĩnh',
    cls: 'border-gold-700 bg-gold-950/70 text-gold-300',
  },
  coLeader: {
    label: 'Đồng Thủ Lĩnh',
    cls: 'border-red-800 bg-red-950/60 text-red-300',
  },
  admin: {
    label: 'Huynh Trưởng',
    cls: 'border-blue-800 bg-blue-950/60 text-blue-300',
  },
  member: {
    label: 'Thành Viên',
    cls: 'border-stone-700 bg-stone-800/80 text-stone-300',
  },
}

function formatTime(iso: string | null): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

export default function AboutClient({
  initialClan,
  initialUpdatedAt,
  initialStale,
  initialError,
  initialOwners,
  canEdit,
}: AboutClientProps) {
  const [clan, setClan] = useState<CocClan | null>(initialClan)
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialUpdatedAt)
  const [stale, setStale] = useState(initialStale)
  const [error, setError] = useState<string | null>(initialError)
  const [owners, setOwners] = useState<CocAccountOwner[]>(initialOwners)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | CocMember['role']>('all')

  const ownerByTag = useMemo(() => {
    const map = new Map<string, CocAccountOwner>()
    owners.forEach((o) => map.set(o.player_tag.toUpperCase(), o))
    return map
  }, [owners])

  const filteredMembers = useMemo(() => {
    const list = clan?.memberList ?? []
    const q = search.trim().toLowerCase()
    return list
      .filter((m) => (roleFilter === 'all' ? true : m.role === roleFilter))
      .filter((m) => {
        if (!q) return true
        const owner = ownerByTag.get(m.tag.toUpperCase())
        return (
          m.name.toLowerCase().includes(q) ||
          m.tag.toLowerCase().includes(q) ||
          (owner?.owner_name.toLowerCase().includes(q) ?? false)
        )
      })
      .sort((a, b) => a.clanRank - b.clanRank)
  }, [clan, ownerByTag, roleFilter, search])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      const res = await fetch('/api/coc/clan?refresh=1')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Không thể đồng bộ dữ liệu')
      setClan(json.clan ?? null)
      setUpdatedAt(json.updatedAt ?? null)
      setStale(Boolean(json.stale))
      setError(json.error ?? null)
      if (Array.isArray(json.owners)) setOwners(json.owners)
      if (json.stale || json.error) {
        toast.error(json.error || 'Đang dùng dữ liệu cache cũ')
      } else {
        toast.success('Đã đồng bộ dữ liệu Clan mới nhất!')
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Đồng bộ thất bại')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      {/* Tiêu đề trang */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="gold-shimmer font-display text-2xl font-black tracking-wide">
            Giới thiệu Clan & Thành viên
          </h1>
          <p className="mt-1 text-xs text-stone-400 sm:text-sm">
            Dữ liệu trực tiếp từ Clash of Clans API
            {updatedAt ? ` • Cập nhật lúc ${formatTime(updatedAt)}` : ''}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-gold flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-60 sm:text-sm"
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Đồng bộ ngay
          </button>
        )}
      </div>

      {/* Cảnh báo lỗi hoặc dữ liệu cũ */}
      {(error || stale) && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-800/70 bg-amber-950/30 px-4 py-3 text-xs text-amber-200 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            {stale
              ? `Đang hiển thị dữ liệu lưu tạm (cache cũ). ${error ?? ''}`
              : error}
          </div>
        </div>
      )}

      {/* Khối thông tin Clan */}
      {clan ? (
        <section className="stone-card mb-6 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              {clan.badgeUrls?.large || clan.badgeUrls?.medium ? (
                <div className="relative h-24 w-24 shrink-0">
                  <Image
                    src={clan.badgeUrls.large || clan.badgeUrls.medium || ''}
                    alt={`Huy hiệu ${clan.name}`}
                    fill
                    sizes="96px"
                    className="object-contain drop-shadow-xl"
                  />
                </div>
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-gold-800 bg-stone-900">
                  <Shield className="h-10 w-10 text-gold-500" />
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <h2 className="font-display text-2xl font-black text-stone-100">
                    {clan.name}
                  </h2>
                  <span className="rounded-md border border-stone-700 bg-stone-800 px-2 py-0.5 font-mono text-xs text-gold-400">
                    {clan.tag}
                  </span>
                </div>
                {clan.description && (
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-400">
                    {clan.description}
                  </p>
                )}
                {clan.labels && clan.labels.length > 0 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    {clan.labels.map((label) => (
                      <span
                        key={label.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-stone-700 bg-stone-900/70 px-2.5 py-0.5 text-[11px] text-stone-300"
                      >
                        {label.iconUrls?.small && (
                          <Image
                            src={label.iconUrls.small}
                            alt={label.name}
                            width={14}
                            height={14}
                          />
                        )}
                        {label.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Chỉ số nhanh Clan */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:min-w-[400px]">
              <div className="rounded-xl border border-stone-800 bg-[#171410] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Shield className="h-3.5 w-3.5 text-gold-400" /> Cấp Clan
                </div>
                <div className="mt-1 text-lg font-black text-stone-100">Lv.{clan.clanLevel}</div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-[#171410] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Users className="h-3.5 w-3.5 text-emerald-400" /> Thành viên
                </div>
                <div className="mt-1 text-lg font-black text-stone-100">{clan.members}/50</div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-[#171410] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" /> Điểm Clan
                </div>
                <div className="mt-1 text-lg font-black text-stone-100">
                  {clan.clanPoints.toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-[#171410] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Crown className="h-3.5 w-3.5 text-cyan-400" /> Bậc CWL
                </div>
                <div className="mt-1 truncate text-sm font-black text-stone-100">
                  {clan.warLeague?.name || '—'}
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-[#171410] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Swords className="h-3.5 w-3.5 text-red-400" /> Thành tích War
                </div>
                <div className="mt-1 text-sm font-black text-stone-100">
                  <span className="text-emerald-400">{clan.warWins ?? 0}T</span>
                  {' / '}
                  <span className="text-red-400">{clan.warLosses ?? 0}B</span>
                  {' / '}
                  <span className="text-stone-400">{clan.warTies ?? 0}H</span>
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-[#171410] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Flame className="h-3.5 w-3.5 text-orange-400" /> Chuỗi thắng
                </div>
                <div className="mt-1 text-lg font-black text-stone-100">
                  {clan.warWinStreak ?? 0}
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="stone-card mb-6 rounded-2xl p-10 text-center">
          <Shield className="mx-auto mb-3 h-10 w-10 text-stone-600" />
          <h2 className="text-base font-bold text-stone-300">Chưa có dữ liệu Clan</h2>
          <p className="mt-1 text-sm text-stone-500">
            Hãy đảm bảo đã thêm biến môi trường <code className="text-gold-400">COC_API_TOKEN</code> trên Vercel và chạy file SQL <code className="text-gold-400">supabase/08_coc_integration.sql</code>.
          </p>
        </section>
      )}

      {/* Bảng thành viên Clan */}
      <section className="stone-card overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-stone-750 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-gold-400">
              <Users className="h-4 w-4" />
              Danh sách thành viên ({filteredMembers.length}
              {clan?.memberList ? `/${clan.memberList.length}` : ''})
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Cột <strong className="text-stone-300">Chủ tài khoản</strong> do Admin gắn tag acc CoC trong trang Quản trị (1 user có thể chơi nhiều acc).
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, #TAG hoặc chủ acc..."
                className="coc-input w-full rounded-lg py-2 pl-9 pr-3 text-xs sm:w-64 sm:text-sm"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | CocMember['role'])}
              className="coc-input rounded-lg px-3 py-2 text-xs sm:text-sm"
            >
              <option value="all">Tất cả chức vụ</option>
              <option value="leader">Thủ Lĩnh</option>
              <option value="coLeader">Đồng Thủ Lĩnh</option>
              <option value="admin">Huynh Trưởng</option>
              <option value="member">Thành Viên</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-750 bg-stone-950/40 text-xs uppercase tracking-wider text-stone-400">
                <th className="w-14 px-4 py-3 text-center">#</th>
                <th className="px-4 py-3">Thành viên</th>
                <th className="px-4 py-3">Chủ tài khoản</th>
                <th className="px-4 py-3 text-center">TH</th>
                <th className="px-4 py-3">Chức vụ</th>
                <th className="px-4 py-3 text-right">Cúp / Rank</th>
                <th className="px-4 py-3 text-right">Donate (Cho / Nhận)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-stone-500">
                    {clan?.memberList?.length
                      ? 'Không tìm thấy thành viên khớp bộ lọc.'
                      : 'Chưa có danh sách thành viên.'}
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m, idx) => {
                  const owner = ownerByTag.get(m.tag.toUpperCase())
                  const role = ROLE_META[m.role] ?? ROLE_META.member
                  const displayLeague = m.leagueTier ?? m.league
                  const leagueIcon =
                    m.leagueTier?.iconUrls?.small ??
                    m.leagueTier?.iconUrls?.large ??
                    m.league?.iconUrls?.small ??
                    m.league?.iconUrls?.medium
                  const leagueName = displayLeague?.name || 'Unranked'
                  return (
                    <tr
                      key={m.tag}
                      className={cn(
                        'transition-colors hover:bg-stone-800/40',
                        idx % 2 === 1 && 'bg-stone-950/20',
                      )}
                    >
                      <td className="px-4 py-3 text-center font-bold text-stone-400">
                        {m.clanRank}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {leagueIcon ? (
                            <Image
                              src={leagueIcon}
                              alt={leagueName}
                              width={28}
                              height={28}
                              className="shrink-0 object-contain"
                            />
                          ) : (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-800 text-[10px] font-bold text-stone-500">
                              ?
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-stone-100">{m.name}</div>
                            <div className="font-mono text-[11px] text-stone-500">{m.tag}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {owner ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-800/70 bg-emerald-950/40 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                            <UserCheck className="h-3 w-3" />
                            {owner.owner_name}
                          </span>
                        ) : (
                          <span className="text-xs italic text-stone-600">Chưa gắn</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex h-7 min-w-[2.2rem] items-center justify-center rounded-lg border border-gold-800 bg-gold-950/50 px-1.5 text-xs font-extrabold text-gold-400">
                          {m.townHallLevel}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('rounded-md border px-2 py-0.5 text-[11px] font-semibold', role.cls)}>
                          {role.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-extrabold text-amber-400">
                          {m.trophies.toLocaleString('vi-VN')}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {leagueName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-xs">
                        <span className="font-bold text-emerald-400">
                          {m.donations.toLocaleString('vi-VN')}
                        </span>
                        <span className="mx-1 text-stone-600">/</span>
                        <span className="text-stone-400">
                          {m.donationsReceived.toLocaleString('vi-VN')}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
