'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import toast from 'react-hot-toast'
import {
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Trophy,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/cn'

interface MyAccount {
  playerTag: string
  playerName: string | null
  inClan: boolean
  rankLevel: number | null
  rankName: string | null
  rankIcon: string | null
  trophies: number | null
  registeredGroupId: number | null
}

interface RankEntry {
  id: number
  groupId: number
  userId: string
  ownerName: string
  playerTag: string
  playerName: string
  rankLevel: number | null
  rankName: string | null
  rankIcon: string | null
  trophies: number
  updatedAt: string
  isMine: boolean
}

interface RankOption {
  level: number
  name: string
  icon: string | null
}

interface RankGroup {
  id: number
  name: string
  minRank: number
  maxRank: number
  minRankName: string
  maxRankName: string
  isClosed: boolean
  winnerEntryId: number | null
  entryCount: number
  canView: boolean
  entries: RankEntry[]
}

interface RankPayload {
  isAdmin: boolean
  updatedAt: string | null
  stale: boolean
  groups: RankGroup[]
  myAccounts: MyAccount[]
  availableRanks: RankOption[]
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

export default function RankClient() {
  const [data, setData] = useState<RankPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  // Form đăng ký của thành viên
  const [selectedTag, setSelectedTag] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState('')

  // Form tạo bảng của Admin
  const [newName, setNewName] = useState('')
  const [newMin, setNewMin] = useState('')
  const [newMax, setNewMax] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/rank')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Không tải được dữ liệu giải Rank')
      setData(json as RankPayload)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không tải được dữ liệu giải Rank')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const unregisteredAccounts = useMemo(
    () => (data?.myAccounts ?? []).filter((a) => a.registeredGroupId === null),
    [data],
  )

  const openGroups = useMemo(
    () => (data?.groups ?? []).filter((g) => !g.isClosed),
    [data],
  )

  useEffect(() => {
    if (!selectedTag && unregisteredAccounts.length > 0) {
      setSelectedTag(unregisteredAccounts[0].playerTag)
    }
  }, [selectedTag, unregisteredAccounts])

  useEffect(() => {
    const ranks = data?.availableRanks ?? []
    if (ranks.length > 0 && !newMin) {
      setNewMin(String(ranks[0].level))
    }
    if (ranks.length > 0 && !newMax) {
      setNewMax(String(ranks[ranks.length - 1].level))
    }
  }, [data?.availableRanks, newMin, newMax])

  const adminCall = async (body: Record<string, unknown>, successMsg?: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/rank/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Thao tác thất bại')
      if (successMsg) toast.success(successMsg)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Thao tác thất bại')
    } finally {
      setBusy(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTag || !selectedGroupId) {
      toast.error('Vui lòng chọn tài khoản CoC và bảng đấu')
      return
    }
    setBusy(true)
    try {
      const res = await fetch('/api/rank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerTag: selectedTag,
          groupId: Number(selectedGroupId),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Đăng ký thất bại')
      toast.success(json.message || 'Đăng ký thành công!')
      setSelectedTag('')
      setSelectedGroupId('')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Đăng ký thất bại')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) {
      toast.error('Vui lòng nhập tên bảng')
      return
    }
    if (newMin === '' || newMax === '') {
      toast.error('Vui lòng chọn khoảng Rank từ / đến')
      return
    }
    await adminCall(
      {
        action: 'createGroup',
        name: newName.trim(),
        minRank: Number(newMin),
        maxRank: Number(newMax),
      },
      `Đã tạo bảng "${newName.trim()}"!`,
    )
    setNewName('')
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center text-stone-400">
        <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-gold-500" />
        Đang tải dữ liệu giải Rank...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-stone-400">Không tải được dữ liệu giải Rank.</p>
        <button onClick={load} className="btn-gold mt-4 rounded-md px-4 py-2 text-sm">
          Thử lại
        </button>
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      {/* Header trang */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="gold-shimmer flex items-center gap-2 font-display text-2xl font-black tracking-wide">
            <Trophy className="h-6 w-6 text-gold-400" />
            Giải đấu Rank
          </h1>
          <p className="mt-1 text-xs text-stone-400 sm:text-sm">
            So đọ theo <strong className="text-stone-200">tổng cúp hiện tại cao nhất</strong> trong từng bảng
            {data.updatedAt ? ` • Đồng bộ lúc ${formatTime(data.updatedAt)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            disabled={busy}
            className="flex items-center gap-2 rounded-lg border border-stone-700 bg-stone-850 px-3.5 py-2 text-xs font-semibold text-stone-200 transition-colors hover:border-gold-700 hover:text-gold-400 sm:text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Tải lại
          </button>
          {data.isAdmin && (
            <button
              type="button"
              onClick={() => adminCall({ action: 'sync' }, 'Đã đồng bộ số cúp Rank mới nhất!')}
              disabled={busy}
              className="btn-gold flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-60 sm:text-sm"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Đồng bộ cúp API
            </button>
          )}
        </div>
      </div>

      {/* Form Admin tạo bảng đấu */}
      {data.isAdmin && (
        <section className="stone-card mb-6 rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gold-400">
            <Plus className="h-4 w-4" />
            Tạo bảng đấu Rank mới (Admin)
          </h2>
          <form onSubmit={handleCreateGroup} className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs text-stone-400">Tên bảng</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="VD: Bảng 1 (Rank 31 → 33)"
                className="coc-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-stone-400">Rank từ</label>
              <select
                value={newMin}
                onChange={(e) => setNewMin(e.target.value)}
                disabled={data.availableRanks.length === 0}
                className="coc-input w-full rounded-lg px-3 py-2 text-sm disabled:opacity-60"
              >
                {data.availableRanks.length === 0 ? (
                  <option value="">Chưa có dữ liệu</option>
                ) : (
                  data.availableRanks.map((r) => (
                    <option key={r.level} value={r.level}>
                      {r.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-stone-400">Rank đến</label>
              <select
                value={newMax}
                onChange={(e) => setNewMax(e.target.value)}
                disabled={data.availableRanks.length === 0}
                className="coc-input w-full rounded-lg px-3 py-2 text-sm disabled:opacity-60"
              >
                {data.availableRanks.length === 0 ? (
                  <option value="">Chưa có dữ liệu</option>
                ) : (
                  data.availableRanks.map((r) => (
                    <option key={r.level} value={r.level}>
                      {r.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={busy}
                className="btn-gold flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                Tạo bảng
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Khối đăng ký cho thành viên */}
      <section className="stone-card mb-6 rounded-2xl p-5">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gold-400">
          <UserCheck className="h-4 w-4" />
          Đăng ký tham gia giải Rank
        </h2>

        {data.myAccounts.length === 0 ? (
          <p className="text-sm text-stone-400">
            Tài khoản của bạn chưa được Admin gắn tag acc Clash of Clans nào. Hãy liên hệ Admin để gắn tag trước khi đăng ký.
          </p>
        ) : unregisteredAccounts.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Tất cả {data.myAccounts.length} tài khoản CoC của bạn đã đăng ký tham gia giải Rank.
          </p>
        ) : openGroups.length === 0 ? (
          <p className="text-sm text-stone-400">
            Hiện chưa có bảng đấu nào đang mở đăng ký.
          </p>
        ) : (
          <form onSubmit={handleRegister} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs text-stone-400">Chọn tài khoản CoC của bạn</label>
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="coc-input w-full rounded-lg px-3 py-2 text-sm"
              >
                {unregisteredAccounts.map((acc) => (
                  <option key={acc.playerTag} value={acc.playerTag}>
                    {acc.playerName || acc.playerTag} ({acc.playerTag})
                    {acc.rankName ? ` • ${acc.rankName}` : acc.rankLevel !== null ? ` • Rank ${acc.rankLevel}` : ''}
                    {acc.trophies !== null ? ` • ${acc.trophies.toLocaleString('vi-VN')} cúp` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs text-stone-400">Chọn bảng đấu</label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="coc-input w-full rounded-lg px-3 py-2 text-sm"
              >
                <option value="">-- Chọn bảng --</option>
                {openGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.minRankName} → {g.maxRankName})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={busy || !selectedTag || !selectedGroupId}
                className="btn-gold flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50"
              >
                <Trophy className="h-4 w-4" />
                Đăng ký ngay
              </button>
            </div>
            <p className="text-xs text-stone-500 sm:col-span-12">
              Lưu ý: Acc đăng ký phải có mức rank nằm trong khoảng của bảng đã chọn. Sau khi đăng ký bạn <strong className="text-stone-300">không thể tự hủy</strong> — liên hệ Admin nếu cần gỡ khỏi bảng.
            </p>
          </form>
        )}
      </section>

      {/* Danh sách các bảng đấu */}
      {data.groups.length === 0 ? (
        <div className="stone-card rounded-2xl p-10 text-center">
          <Shield className="mx-auto mb-3 h-10 w-10 text-stone-600" />
          <p className="text-sm text-stone-400">
            Chưa có bảng đấu Rank nào được tạo.
            {data.isAdmin ? ' Dùng form bên trên để tạo bảng đầu tiên.' : ''}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {data.groups.map((group) => {
            const winner = group.entries.find((e) => e.id === group.winnerEntryId) ?? null
            return (
              <section key={group.id} className="stone-card overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-750 p-4 sm:p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-stone-100 sm:text-lg">
                        {group.name}
                      </h3>
                      <span className="rounded-md border border-gold-800 bg-gold-950/50 px-2 py-0.5 text-xs font-bold text-gold-300">
                        {group.minRankName} → {group.maxRankName}
                      </span>
                      <span
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                          group.isClosed
                            ? 'border-red-900 bg-red-950/50 text-red-300'
                            : 'border-emerald-800 bg-emerald-950/40 text-emerald-300',
                        )}
                      >
                        {group.isClosed ? 'Đã đóng đăng ký' : 'Đang mở đăng ký'}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-stone-400">
                      <Users className="h-3.5 w-3.5" />
                      {group.entryCount} tài khoản đã tham gia
                      {winner && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded border border-gold-700 bg-gold-950/60 px-2 py-0.5 text-[11px] font-bold text-gold-300">
                          <Crown className="h-3 w-3" />
                          Vô địch: {winner.playerName} ({winner.trophies.toLocaleString('vi-VN')} cúp)
                        </span>
                      )}
                    </p>
                  </div>

                  {data.isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          adminCall(
                            { action: 'toggleClose', groupId: group.id, isClosed: !group.isClosed },
                            group.isClosed ? `Đã mở đăng ký ${group.name}` : `Đã đóng đăng ký ${group.name}`,
                          )
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-850 px-3 py-1.5 text-xs font-semibold text-stone-200 transition-colors hover:border-gold-700 hover:text-gold-400"
                      >
                        {group.isClosed ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {group.isClosed ? 'Mở' : 'Đóng'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (confirm(`Xóa "${group.name}" và toàn bộ danh sách đăng ký bên trong?`)) {
                            adminCall({ action: 'deleteGroup', groupId: group.id }, `Đã xóa ${group.name}`)
                          }
                        }}
                        className="flex items-center gap-1.5 rounded-lg border border-red-900 bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa bảng
                      </button>
                    </div>
                  )}
                </div>

                {!group.canView ? (
                  <div className="px-5 py-8 text-center text-sm text-stone-500">
                    <Lock className="mx-auto mb-2 h-6 w-6 text-stone-600" />
                    Bạn chưa có tài khoản nào trong <strong className="text-stone-300">{group.name}</strong> nên không xem được danh sách thành viên bảng này.
                  </div>
                ) : group.entries.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-stone-500">
                    Chưa có thành viên nào đăng ký vào bảng này.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-stone-750 bg-stone-950/40 text-xs uppercase tracking-wider text-stone-400">
                          <th className="w-16 px-4 py-3 text-center">Hạng</th>
                          <th className="px-4 py-3">Tài khoản CoC</th>
                          <th className="px-4 py-3">Chủ tài khoản</th>
                          <th className="px-4 py-3 text-center">Mức Rank</th>
                          <th className="px-4 py-3 text-right">Tổng cúp hiện tại</th>
                          {data.isAdmin && <th className="px-4 py-3 text-right">Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/80">
                        {group.entries.map((entry, idx) => {
                          const isWinner = group.winnerEntryId === entry.id
                          return (
                            <tr
                              key={entry.id}
                              className={cn(
                                'transition-colors hover:bg-stone-800/40',
                                isWinner
                                  ? 'bg-gold-950/30'
                                  : entry.isMine
                                    ? 'bg-emerald-950/15'
                                    : idx % 2 === 1 && 'bg-stone-950/20',
                              )}
                            >
                              <td className="px-4 py-3 text-center font-black">
                                {isWinner ? (
                                  <span className="inline-flex items-center gap-1 rounded border border-gold-600 bg-gold-950 px-2 py-0.5 text-xs text-gold-300">
                                    <Crown className="h-3 w-3" /> #1
                                  </span>
                                ) : idx === 0 ? (
                                  <span className="text-gold-400">#1</span>
                                ) : idx === 1 ? (
                                  <span className="text-stone-200">#2</span>
                                ) : idx === 2 ? (
                                  <span className="text-amber-600">#3</span>
                                ) : (
                                  <span className="text-stone-400">#{idx + 1}</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  {entry.rankIcon ? (
                                    <Image
                                      src={entry.rankIcon}
                                      alt={entry.rankName || 'Rank'}
                                      width={28}
                                      height={28}
                                      className="shrink-0 object-contain"
                                    />
                                  ) : (
                                    <Shield className="h-6 w-6 text-stone-600" />
                                  )}
                                  <div>
                                    <div className="font-bold text-stone-100">
                                      {entry.playerName}
                                      {entry.isMine && (
                                        <span className="ml-2 rounded border border-emerald-800 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                          Của bạn
                                        </span>
                                      )}
                                    </div>
                                    <div className="font-mono text-[11px] text-stone-500">
                                      {entry.playerTag}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs font-semibold text-stone-300">
                                {entry.ownerName}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span className="rounded-md border border-stone-700 bg-stone-800 px-2 py-0.5 text-xs font-semibold text-stone-200">
                                  {entry.rankName || (entry.rankLevel !== null ? `Rank ${entry.rankLevel}` : '—')}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="text-base font-black text-amber-400">
                                  {entry.trophies.toLocaleString('vi-VN')}
                                </span>
                              </td>
                              {data.isAdmin && (
                                <td className="px-4 py-3 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        adminCall(
                                          {
                                            action: 'setWinner',
                                            groupId: group.id,
                                            winnerEntryId: isWinner ? null : entry.id,
                                          },
                                          isWinner
                                            ? 'Đã bỏ chốt người thắng'
                                            : `Đã chốt ${entry.playerName} là người thắng cuộc!`,
                                        )
                                      }
                                      className={cn(
                                        'rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors',
                                        isWinner
                                          ? 'border-gold-600 bg-gold-950 text-gold-300'
                                          : 'border-stone-700 bg-stone-850 text-stone-300 hover:border-gold-700 hover:text-gold-400',
                                      )}
                                    >
                                      {isWinner ? 'Bỏ chốt' : 'Chốt thắng'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        if (confirm(`Xóa ${entry.playerName} (${entry.playerTag}) khỏi ${group.name}?`)) {
                                          adminCall(
                                            { action: 'removeEntry', entryId: entry.id },
                                            `Đã xóa ${entry.playerName} khỏi ${group.name}`,
                                          )
                                        }
                                      }}
                                      title="Xóa acc khỏi bảng"
                                      className="rounded-md border border-red-900/70 p-1.5 text-red-400 transition-colors hover:bg-red-950"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </main>
  )
}
