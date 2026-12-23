'use client'

import { useState } from 'react'
import Image from 'next/image'
import toast from 'react-hot-toast'
import { AlertTriangle, Crown, Loader2, RefreshCw, Shield, Users } from 'lucide-react'
import type { CocCwlGroup } from '@/lib/coc'

interface CwlGroupPanelProps {
  initialGroup: CocCwlGroup | null
  initialNotFound: boolean
  initialUpdatedAt: string | null
  initialStale: boolean
  initialError: string | null
  canEdit: boolean
  myClanTag: string
}

const STATE_LABELS: Record<string, string> = {
  preparation: 'Đang chuẩn bị',
  inWar: 'Đang diễn ra',
  ended: 'Đã kết thúc',
  notInWar: 'Chưa vào mùa CWL',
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

export default function CwlGroupPanel({
  initialGroup,
  initialNotFound,
  initialUpdatedAt,
  initialStale,
  initialError,
  canEdit,
  myClanTag,
}: CwlGroupPanelProps) {
  const [group, setGroup] = useState<CocCwlGroup | null>(initialGroup)
  const [notFound, setNotFound] = useState(initialNotFound)
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialUpdatedAt)
  const [stale, setStale] = useState(initialStale)
  const [error, setError] = useState<string | null>(initialError)
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      const res = await fetch('/api/coc/cwl?refresh=1')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Không thể đồng bộ dữ liệu CWL')
      setGroup(json.group ?? null)
      setNotFound(Boolean(json.notFound))
      setUpdatedAt(json.updatedAt ?? null)
      setStale(Boolean(json.stale))
      setError(json.error ?? null)
      if (json.stale || json.error) toast.error(json.error || 'Đang dùng dữ liệu cache cũ')
      else toast.success('Đã cập nhật dữ liệu CWL!')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Đồng bộ thất bại')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 pb-12">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="gold-shimmer flex items-center gap-2 font-display text-xl font-black tracking-wide sm:text-2xl">
            <Crown className="h-6 w-6 text-gold-400" />
            Bảng đấu CWL (Clan War League)
          </h2>
          <p className="mt-1 text-xs text-stone-400 sm:text-sm">
            {group ? (
              <>
                Mùa <span className="font-mono font-bold text-gold-400">{group.season}</span>
                {' • '}
                Trạng thái: <strong className="text-stone-200">{STATE_LABELS[group.state] || group.state}</strong>
              </>
            ) : (
              'Dữ liệu trực tiếp từ Clash of Clans API'
            )}
            {updatedAt ? ` • Cập nhật ${formatTime(updatedAt)}` : ''}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-gold flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-60 sm:text-sm"
          >
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Đồng bộ CWL
          </button>
        )}
      </div>

      {(error || stale) && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-800/70 bg-amber-950/30 px-4 py-3 text-xs text-amber-200 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>{stale ? `Đang hiển thị cache cũ. ${error ?? ''}` : error}</div>
        </div>
      )}

      {notFound ? (
        <div className="stone-card rounded-2xl p-10 text-center">
          <Crown className="mx-auto mb-3 h-10 w-10 text-stone-600" />
          <h3 className="text-base font-bold text-stone-200">Hiện chưa diễn ra mùa CWL</h3>
          <p className="mt-1 text-sm text-stone-500">
            Clan War League chỉ mở dữ liệu trong thời gian diễn ra mùa giải (đầu mỗi tháng).
          </p>
        </div>
      ) : !group ? (
        <div className="stone-card rounded-2xl p-10 text-center">
          <Shield className="mx-auto mb-3 h-10 w-10 text-stone-600" />
          <h3 className="text-base font-bold text-stone-200">Chưa có dữ liệu bảng đấu CWL</h3>
          <p className="mt-1 text-sm text-stone-500">
            Kiểm tra biến môi trường <code className="text-gold-400">COC_API_TOKEN</code> trên server hoặc thử đồng bộ lại.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Danh sách 8 clan trong bảng */}
          <div className="stone-card overflow-hidden rounded-2xl">
            <div className="border-b border-stone-750 px-5 py-3.5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gold-400">
                <Users className="h-4 w-4" />
                {group.clans.length} Clan trong bảng đấu
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-750 bg-stone-950/40 text-xs uppercase tracking-wider text-stone-400">
                    <th className="w-12 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Clan</th>
                    <th className="px-4 py-3 text-center">Cấp Clan</th>
                    <th className="px-4 py-3 text-center">Danh sách đăng ký</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {group.clans.map((c, idx) => {
                    const isMine = c.tag.toUpperCase() === myClanTag.toUpperCase()
                    return (
                      <tr
                        key={c.tag}
                        className={isMine ? 'bg-gold-950/25' : 'transition-colors hover:bg-stone-800/40'}
                      >
                        <td className="px-4 py-3 text-center font-bold text-stone-400">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {c.badgeUrls?.small ? (
                              <Image src={c.badgeUrls.small} alt={c.name} width={32} height={32} className="shrink-0" />
                            ) : (
                              <Shield className="h-7 w-7 text-stone-600" />
                            )}
                            <div>
                              <div className="flex items-center gap-2 font-bold text-stone-100">
                                {c.name}
                                {isMine && (
                                  <span className="rounded border border-gold-700 bg-gold-950 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gold-300">
                                    Clan mình
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[11px] text-stone-500">{c.tag}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="rounded-md border border-stone-700 bg-stone-800 px-2 py-0.5 text-xs font-bold text-gold-400">
                            Lv.{c.clanLevel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center text-stone-300">
                          {c.members?.length ?? 0} thành viên
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tóm tắt các vòng đấu */}
          <div className="stone-card rounded-2xl p-5">
            <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-gold-400">
              Lịch các vòng đấu ({group.rounds.length} ngày)
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {group.rounds.map((r, idx) => {
                const activeTags = r.warTags.filter((t) => t !== '#0')
                const ready = activeTags.length > 0
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border px-3 py-3 text-center ${
                      ready
                        ? 'border-emerald-800/70 bg-emerald-950/30 text-emerald-300'
                        : 'border-stone-800 bg-stone-900/50 text-stone-500'
                    }`}
                  >
                    <div className="text-xs font-extrabold uppercase">Ngày {idx + 1}</div>
                    <div className="mt-1 text-[11px]">
                      {ready ? `${activeTags.length} trận` : 'Chưa bốc'}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
