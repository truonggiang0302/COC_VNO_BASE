'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Check,
  ChevronDown,
  Copy,
  Eraser,
  Flag,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Save,
  Settings2,
  Shield,
  ShieldAlert,
  Star,
  Swords,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react'

type BattleStatus = 'setup' | 'running' | 'finished'

interface MatchData {
  round: number
  side: number
  attackerIdx: number
  defenderIdx: number
  stars: number | null
  pct: number | null
}

interface BattleRegistration {
  id: number
  userId: string
  ownerName: string
  playerTag: string
  playerName: string
  createdAt: string
  isMine: boolean
}

interface MyCocAccount {
  playerTag: string
  playerName: string | null
  registered: boolean
}

interface BattlePayload {
  status: BattleStatus
  format: number
  roundsCount: number
  team1Name: string
  team2Name: string
  team1: string[]
  team2: string[]
  matches: MatchData[]
  registrations?: BattleRegistration[]
  myAccounts?: MyCocAccount[]
  // Server quyết định: chỉ admin/super_admin mới sửa được (viewer chỉ xem)
  canEdit?: boolean
}

interface MatchCell {
  attackerIdx: number
  defenderIdx: number
  stars: number | null
  pct: number | null
}

const FORMAT_OPTIONS = [2, 3, 5, 6, 8, 10]
const MAX_ROUNDS = 5

function resizeNames(names: string[], n: number, prefix: string): string[] {
  return Array.from({ length: n }, (_, i) => names[i]?.trim() || `${prefix} ${i + 1}`)
}

function isPlayed(m: MatchCell): boolean {
  return m.stars !== null || m.pct !== null
}

function matchKey(round: number, side: number, attackerIdx: number): string {
  return `${round}-${side}-${attackerIdx}`
}

function upsertMatchList(matches: MatchData[], next: MatchData): MatchData[] {
  const idx = matches.findIndex(
    (m) => m.round === next.round && m.side === next.side && m.attackerIdx === next.attackerIdx,
  )
  if (idx === -1) return [...matches, next]
  const copy = matches.slice()
  copy[idx] = next
  return copy
}

function PctInput({
  value,
  disabled,
  onCommit,
}: {
  value: number | null
  disabled: boolean
  onCommit: (raw: string) => void
}) {
  const [draft, setDraft] = useState(value !== null ? String(value) : '')
  const focusedRef = useRef(false)

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value !== null ? String(value) : '')
    }
  }, [value])

  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      max={100}
      step={0.1}
      placeholder="0-100"
      disabled={disabled}
      value={draft}
      onFocus={() => {
        focusedRef.current = true
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        focusedRef.current = false
        const cur = value === null ? '' : String(value)
        if (draft !== cur) onCommit(draft)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
      className="coc-input w-full rounded-xl py-2.5 pl-2.5 pr-6 text-right text-sm font-extrabold text-emerald-400 focus:outline-none disabled:opacity-60 sm:text-base"
    />
  )
}

export default function TeamBattleClient() {
  const [data, setData] = useState<BattlePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [activeTab, setActiveTab] = useState(0)
  const [canEdit, setCanEdit] = useState(false)
  const [forbidden, setForbidden] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [showStartConfirm, setShowStartConfirm] = useState(false)
  const [selectedRegTag, setSelectedRegTag] = useState('')
  const [registering, setRegistering] = useState(false)
  const cellSeqRef = useRef<Map<string, number>>(new Map())

  // Cấu hình (chỉ sửa được khi status = setup)
  const [cfgFormat, setCfgFormat] = useState(5)
  const [cfgRounds, setCfgRounds] = useState(3)
  const [cfgTeam1Name, setCfgTeam1Name] = useState('BẢNG 1')
  const [cfgTeam2Name, setCfgTeam2Name] = useState('BẢNG 2')
  const [cfgTeam1, setCfgTeam1] = useState<string[]>([])
  const [cfgTeam2, setCfgTeam2] = useState<string[]>([])

  const applyPayload = useCallback((payload: BattlePayload) => {
    setData(payload)
    setCanEdit(payload.canEdit === true)
    setCfgFormat(payload.format)
    setCfgRounds(payload.roundsCount)
    setCfgTeam1Name(payload.team1Name)
    setCfgTeam2Name(payload.team2Name)
    setCfgTeam1(resizeNames(payload.team1 ?? [], payload.format, 'Thành viên 1.'))
    setCfgTeam2(resizeNames(payload.team2 ?? [], payload.format, 'Thành viên 2.'))
    if (payload.status === 'finished') setActiveTab(payload.roundsCount)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/team-battle')
      const json = await res.json()
      if (res.status === 401 || res.status === 403) {
        setForbidden(true)
        return
      }
      if (!res.ok) throw new Error(json.error || 'Không tải được dữ liệu')
      applyPayload(json as BattlePayload)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không tải được dữ liệu')
    } finally {
      setLoading(false)
    }
  }, [applyPayload])

  useEffect(() => {
    load()
  }, [load])

  const postAction = useCallback(
    async (body: Record<string, unknown>, successMsg?: string) => {
      // Chốt chặn cuối phía client: viewer không gọi API sửa được.
      // (Server vẫn là chốt chặn bắt buộc — POST sẽ trả 403 cho viewer.)
      if (!canEdit) {
        toast.error('Chỉ admin/super_admin mới có quyền thao tác')
        throw new Error('forbidden')
      }
      setBusy(true)
      try {
        const res = await fetch('/api/team-battle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || 'Thao tác thất bại')
        if (json && typeof json === 'object' && 'status' in json) {
          applyPayload(json as BattlePayload)
          if (body.action === 'start') setActiveTab(0)
          if (body.action === 'reset') setActiveTab(0)
        }
        if (successMsg) toast.success(successMsg)
        return json
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Thao tác thất bại')
        throw e
      } finally {
        setBusy(false)
      }
    },
    [applyPayload, canEdit],
  )

  // ----- Dựng toàn bộ trận đấu từ dữ liệu sparse -----
  const roundsFull = useMemo<MatchCell[][][]>(() => {
    if (!data) return []
    const out: MatchCell[][][] = []
    for (let r = 0; r < data.roundsCount; r++) {
      const roundTeams: MatchCell[][] = []
      for (let side = 1; side <= 2; side++) {
        const cells: MatchCell[] = []
        for (let a = 0; a < data.format; a++) {
          const found = data.matches.find(
            (m) => m.round === r && m.side === side && m.attackerIdx === a,
          )
          cells.push({
            attackerIdx: a,
            defenderIdx: found?.defenderIdx ?? (a + r) % data.format,
            stars: found?.stars ?? null,
            pct: found?.pct ?? null,
          })
        }
        roundTeams.push(cells)
      }
      out.push(roundTeams)
    }
    return out
  }, [data])

  const stats = useMemo(() => {
    if (!data) return null
    const roundBreakdown: Array<{
      t1Stars: number; t1PctSum: number; t1AvgPct: string; t1Played: number
      t2Stars: number; t2PctSum: number; t2AvgPct: string; t2Played: number
      totalPlayed: number
    }> = []
    let totalT1Stars = 0, totalT1Pct = 0, totalT1Played = 0
    let totalT2Stars = 0, totalT2Pct = 0, totalT2Played = 0

    const playerStats = [
      ...data.team1.map((name, idx) => ({
        team: 1 as const, teamName: data.team1Name, idx, name,
        stars: 0, pctSum: 0, attacks: 0, threeStars: 0,
      })),
      ...data.team2.map((name, idx) => ({
        team: 2 as const, teamName: data.team2Name, idx, name,
        stars: 0, pctSum: 0, attacks: 0, threeStars: 0,
      })),
    ]

    roundsFull.forEach((roundTeams, r) => {
      let t1Stars = 0, t1PctSum = 0, t1Played = 0
      let t2Stars = 0, t2PctSum = 0, t2Played = 0
      roundTeams[0].forEach((m) => {
        if (isPlayed(m)) {
          t1Played++; t1Stars += Number(m.stars || 0); t1PctSum += Number(m.pct || 0)
          const p = playerStats.find((x) => x.team === 1 && x.idx === m.attackerIdx)
          if (p) { p.attacks++; p.stars += Number(m.stars || 0); p.pctSum += Number(m.pct || 0); if (m.stars === 3) p.threeStars++ }
        }
      })
      roundTeams[1].forEach((m) => {
        if (isPlayed(m)) {
          t2Played++; t2Stars += Number(m.stars || 0); t2PctSum += Number(m.pct || 0)
          const p = playerStats.find((x) => x.team === 2 && x.idx === m.attackerIdx)
          if (p) { p.attacks++; p.stars += Number(m.stars || 0); p.pctSum += Number(m.pct || 0); if (m.stars === 3) p.threeStars++ }
        }
      })
      const t1PctSumR = Math.round(t1PctSum * 10) / 10
      const t2PctSumR = Math.round(t2PctSum * 10) / 10
      roundBreakdown.push({
        t1Stars, t1PctSum: t1PctSumR,
        t1AvgPct: t1Played > 0 ? (t1PctSum / data.format).toFixed(1) : '0.0', t1Played,
        t2Stars, t2PctSum: t2PctSumR,
        t2AvgPct: t2Played > 0 ? (t2PctSum / data.format).toFixed(1) : '0.0', t2Played,
        totalPlayed: t1Played + t2Played,
      })
      totalT1Stars += t1Stars; totalT1Pct += t1PctSumR; totalT1Played += t1Played
      totalT2Stars += t2Stars; totalT2Pct += t2PctSumR; totalT2Played += t2Played
      void r
    })

    totalT1Pct = Math.round(totalT1Pct * 10) / 10
    totalT2Pct = Math.round(totalT2Pct * 10) / 10
    const totalAttacksPerTeam = data.format * data.roundsCount
    const t1Avg = (totalT1Pct / totalAttacksPerTeam).toFixed(2)
    const t2Avg = (totalT2Pct / totalAttacksPerTeam).toFixed(2)
    let winner = 0
    if (totalT1Stars > totalT2Stars) winner = 1
    else if (totalT2Stars > totalT1Stars) winner = 2
    else if (totalT1Pct > totalT2Pct) winner = 1
    else if (totalT2Pct > totalT1Pct) winner = 2

    playerStats.sort((a, b) =>
      b.stars !== a.stars ? b.stars - a.stars
      : b.pctSum !== a.pctSum ? b.pctSum - a.pctSum
      : b.threeStars - a.threeStars,
    )

    return {
      totalT1Stars, totalT1Pct, t1Avg, totalT1Played,
      totalT2Stars, totalT2Pct, t2Avg, totalT2Played,
      totalPlayed: totalT1Played + totalT2Played,
      totalMatches: data.format * data.roundsCount * 2,
      winner, roundBreakdown, playerStats,
    }
  }, [data, roundsFull])

  // ----- Cập nhật điểm kiểu Optimistic UI (không khóa toàn trang) -----
  const saveMatchOptimistic = useCallback(
    async (
      next: MatchData,
      prev: MatchData | null,
      options?: { clear?: boolean; successMsg?: string },
    ) => {
      if (!canEdit) {
        toast.error('Chỉ admin/super_admin mới có quyền thao tác')
        return
      }
      const key = matchKey(next.round, next.side, next.attackerIdx)
      const seq = (cellSeqRef.current.get(key) ?? 0) + 1
      cellSeqRef.current.set(key, seq)

      // Cập nhật UI ngay lập tức
      setData((curr) =>
        curr ? { ...curr, matches: upsertMatchList(curr.matches, next) } : curr,
      )

      try {
        const res = await fetch('/api/team-battle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'match',
            round: next.round,
            side: next.side,
            attackerIdx: next.attackerIdx,
            defenderIdx: next.defenderIdx,
            stars: next.stars,
            pct: next.pct,
            clear: options?.clear === true,
          }),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || 'Thao tác thất bại')
        // Chỉ ghi đè nếu không có thao tác mới hơn trên cùng ô này
        if (cellSeqRef.current.get(key) === seq && json?.match) {
          setData((curr) =>
            curr ? { ...curr, matches: upsertMatchList(curr.matches, json.match as MatchData) } : curr,
          )
        }
        if (options?.successMsg) toast.success(options.successMsg)
      } catch (e) {
        // Hoàn tác nếu API lỗi và chưa có thao tác mới hơn ghi đè
        if (cellSeqRef.current.get(key) === seq) {
          setData((curr) => {
            if (!curr) return curr
            if (prev) return { ...curr, matches: upsertMatchList(curr.matches, prev) }
            return {
              ...curr,
              matches: curr.matches.filter(
                (m) =>
                  !(
                    m.round === next.round &&
                    m.side === next.side &&
                    m.attackerIdx === next.attackerIdx
                  ),
              ),
            }
          })
        }
        toast.error(e instanceof Error ? e.message : 'Thao tác thất bại')
      }
    },
    [canEdit],
  )

  const getPrevMatch = (round: number, side: number, attackerIdx: number): MatchData | null => {
    return (
      data?.matches.find(
        (m) => m.round === round && m.side === side && m.attackerIdx === attackerIdx,
      ) ?? null
    )
  }

  // ----- Handlers nhập điểm -----
  const handleDefender = (round: number, side: number, attackerIdx: number, defenderIdx: number) => {
    const cur = roundsFull[round]?.[side - 1]?.[attackerIdx]
    if (!cur) return
    saveMatchOptimistic(
      { round, side, attackerIdx, defenderIdx, stars: cur.stars, pct: cur.pct },
      getPrevMatch(round, side, attackerIdx),
    )
  }

  const handleStars = (round: number, side: number, attackerIdx: number, stars: number) => {
    const cur = roundsFull[round]?.[side - 1]?.[attackerIdx]
    if (!cur) return
    let pct = cur.pct
    if (stars === 3) pct = 100
    else if (stars === 0 && pct === 100) pct = 0
    saveMatchOptimistic(
      { round, side, attackerIdx, defenderIdx: cur.defenderIdx, stars, pct },
      getPrevMatch(round, side, attackerIdx),
    )
  }

  const handlePct = (round: number, side: number, attackerIdx: number, raw: string) => {
    const cur = roundsFull[round]?.[side - 1]?.[attackerIdx]
    if (!cur) return
    const prev = getPrevMatch(round, side, attackerIdx)
    if (raw.trim() === '') {
      saveMatchOptimistic(
        { round, side, attackerIdx, defenderIdx: cur.defenderIdx, stars: cur.stars, pct: null },
        prev,
      )
      return
    }
    let val = parseFloat(raw)
    if (Number.isNaN(val)) val = 0
    val = Math.round(Math.min(100, Math.max(0, val)) * 10) / 10
    let stars = cur.stars
    if (val === 100) stars = 3
    else if (stars === null) stars = val >= 50 ? 1 : 0
    saveMatchOptimistic(
      { round, side, attackerIdx, defenderIdx: cur.defenderIdx, stars, pct: val },
      prev,
    )
  }

  const handleClear = (round: number, side: number, attackerIdx: number) => {
    const cur = roundsFull[round]?.[side - 1]?.[attackerIdx]
    saveMatchOptimistic(
      { round, side, attackerIdx, defenderIdx: cur?.defenderIdx ?? 0, stars: null, pct: null },
      getPrevMatch(round, side, attackerIdx),
      { clear: true, successMsg: 'Đã xóa kết quả lượt đánh' },
    )
  }

  const handleSaveConfig = () => {
    postAction({
      action: 'saveConfig',
      format: cfgFormat,
      roundsCount: cfgRounds,
      team1Name: cfgTeam1Name,
      team2Name: cfgTeam2Name,
      team1: cfgTeam1,
      team2: cfgTeam2,
    }, 'Đã lưu cấu hình giải đấu').catch(() => {})
  }

  const handleCopyReport = async () => {
    if (!data || !stats) return
    const lines: string[] = []
    lines.push(`⚔️ KẾT QUẢ ĐẤU TỔ ĐỘI ${data.format}VS${data.format} (${data.roundsCount} ROUND) ⚔️`)
    lines.push(`🏆 ${data.team1Name}: ${stats.totalT1Stars}★ (TB ${stats.t1Avg}% | Tổng ${stats.totalT1Pct}%)`)
    lines.push(`🏆 ${data.team2Name}: ${stats.totalT2Stars}★ (TB ${stats.t2Avg}% | Tổng ${stats.totalT2Pct}%)`)
    if (stats.totalPlayed > 0) {
      if (stats.winner === 1) lines.push(`👑 Dẫn trước / Thắng: ${data.team1Name}`)
      else if (stats.winner === 2) lines.push(`👑 Dẫn trước / Thắng: ${data.team2Name}`)
      else lines.push('🤝 Tỷ số hiện tại: HÒA')
    }
    lines.push('-----------------------------------')
    roundsFull.forEach((roundTeams, r) => {
      const rs = stats.roundBreakdown[r]
      lines.push(`📌 ROUND ${r + 1}: ${data.team1Name} [${rs.t1Stars}★ - ${rs.t1PctSum}%] vs ${data.team2Name} [${rs.t2Stars}★ - ${rs.t2PctSum}%]`)
      roundTeams[0].forEach((m) => {
        if (isPlayed(m)) lines.push(`  • ${data.team1[m.attackerIdx]} ➔ ${data.team2[m.defenderIdx]}: ${m.stars ?? 0}★ (${m.pct ?? 0}%)`)
      })
      roundTeams[1].forEach((m) => {
        if (isPlayed(m)) lines.push(`  • ${data.team2[m.attackerIdx]} ➔ ${data.team1[m.defenderIdx]}: ${m.stars ?? 0}★ (${m.pct ?? 0}%)`)
      })
    })
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Đã copy báo cáo! Dán vào Zalo/Discord ngay.')
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'; ta.style.left = '-9999px'
      document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy'); toast.success('Đã copy báo cáo!') }
      catch { toast.error('Không thể copy tự động') }
      document.body.removeChild(ta)
    }
  }

  const myUnregisteredAccounts = useMemo(
    () => (data?.myAccounts ?? []).filter((a) => !a.registered),
    [data?.myAccounts],
  )

  useEffect(() => {
    if (!selectedRegTag && myUnregisteredAccounts.length > 0) {
      setSelectedRegTag(myUnregisteredAccounts[0].playerTag)
    }
  }, [selectedRegTag, myUnregisteredAccounts])

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center text-stone-400">
        <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-gold-500" />
        Đang tải dữ liệu giải đấu...
      </div>
    )
  }

  if (forbidden) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="stone-card rounded-2xl p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-red-400" />
          <h2 className="text-lg font-bold text-stone-100">Không có quyền truy cập</h2>
          <p className="mt-1 text-sm text-stone-400">Bạn cần đăng nhập để xem dữ liệu Đấu tổ đội.</p>
        </div>
      </div>
    )
  }

  if (!data || !stats) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-stone-400">Không tải được dữ liệu.</p>
        <button onClick={load} className="btn-gold mt-4 rounded-md px-4 py-2 text-sm">Thử lại</button>
      </div>
    )
  }

  const editable = canEdit && data.status === 'running'
  const readOnly = !canEdit
  const isSetup = data.status === 'setup'
  const isFinished = data.status === 'finished'
  const summaryTab = data.roundsCount
  const perRoundMatches = data.format * 2

  const isPlaceholder = (name: string, prefix: string) => {
    const trimmed = name.trim()
    return !trimmed || new RegExp(`^${prefix}\\s*\\d+$`).test(trimmed)
  }

  const assignToTeam = (team: 1 | 2, playerName: string) => {
    const prefix = team === 1 ? 'Thành viên 1.' : 'Thành viên 2.'
    const current = team === 1 ? cfgTeam1 : cfgTeam2
    const setter = team === 1 ? setCfgTeam1 : setCfgTeam2
    const teamLabel = team === 1 ? cfgTeam1Name : cfgTeam2Name

    if (current.some((n) => n.trim().toLowerCase() === playerName.trim().toLowerCase())) {
      toast.error(`${playerName} đã có trong ${teamLabel}`)
      return
    }
    const emptyIdx = current.findIndex((n) => isPlaceholder(n, prefix))
    if (emptyIdx === -1) {
      toast.error(`${teamLabel} đã đủ ${cfgFormat} thành viên (${cfgFormat}vs${cfgFormat})!`)
      return
    }
    setter((prev) => prev.map((v, idx) => (idx === emptyIdx ? playerName : v)))
    toast.success(`Đã xếp ${playerName} vào ${teamLabel} (#${emptyIdx + 1})`)
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRegTag) {
      toast.error('Vui lòng chọn tài khoản CoC muốn đăng ký')
      return
    }
    setRegistering(true)
    try {
      const res = await fetch('/api/team-battle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', playerTag: selectedRegTag }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Đăng ký thất bại')
      if (json && typeof json === 'object' && 'status' in json) {
        applyPayload(json as BattlePayload)
      }
      setSelectedRegTag('')
      toast.success(json.message || 'Đã đăng ký tham gia giải!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đăng ký thất bại')
    } finally {
      setRegistering(false)
    }
  }

  const registrations = data?.registrations ?? []

  const changeFormat = (n: number) => {
    setCfgFormat(n)
    setCfgTeam1((prev) => resizeNames(prev, n, 'Thành viên 1.'))
    setCfgTeam2((prev) => resizeNames(prev, n, 'Thành viên 2.'))
  }

  const renderMatchCard = (roundIdx: number, side: 1 | 2, match: MatchCell) => {
    const attackerName = side === 1 ? data.team1[match.attackerIdx] : data.team2[match.attackerIdx]
    const defendersList = side === 1 ? data.team2 : data.team1
    const attackerColor = side === 1 ? 'text-gold-400' : 'text-red-400'
    const defenderColor = side === 1 ? 'text-red-300' : 'text-gold-300'
    const played = isPlayed(match)

    return (
      <div
        key={`${roundIdx}-${side}-${match.attackerIdx}`}
        className={`rounded-2xl border bg-[#171410] p-3.5 transition ${
          played ? 'border-emerald-700/60' : 'border-stone-750 hover:border-stone-600'
        }`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-xs font-bold text-stone-400">
              #{match.attackerIdx + 1}
            </span>
            <span className={`text-sm font-extrabold sm:text-base ${attackerColor}`}>{attackerName}</span>
            <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[11px] font-bold text-gold-400 sm:text-xs">⚔️ đánh</span>
            <div className="relative inline-block">
              <select
                value={match.defenderIdx}
                disabled={!editable}
                onChange={(e) => handleDefender(roundIdx, side, match.attackerIdx, Number(e.target.value))}
                className={`coc-input appearance-none rounded-xl py-1.5 pl-3 pr-7 text-xs font-bold focus:outline-none sm:text-sm ${defenderColor} ${!editable ? 'opacity-60' : 'cursor-pointer'}`}
              >
                {defendersList.map((defName, dIdx) => (
                  <option key={dIdx} value={dIdx}>{defName}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-stone-400" />
            </div>
          </div>
          {played && editable ? (
            <button
              onClick={() => handleClear(roundIdx, side, match.attackerIdx)}
              title="Xóa kết quả trận này"
              className="p-2 -mr-1 text-stone-400 transition hover:text-red-400 disabled:opacity-50"
            >
              <Eraser className="h-4 w-4" />
            </button>
          ) : (
            <span className="shrink-0 text-[11px] italic text-stone-500">{played ? '' : 'Chưa nhập'}</span>
          )}
        </div>

        <div className="grid grid-cols-12 items-center gap-2">
          <div className="col-span-8 flex items-center gap-1.5">
            {[0, 1, 2, 3].map((s) => {
              const isSelected = match.stars !== null && Number(match.stars) === s
              let cls = 'border-stone-700 bg-stone-800/90 text-stone-400 hover:border-gold-600 hover:text-gold-300 active:bg-stone-700'
              if (isSelected) {
                if (s === 3) cls = 'btn-gold border font-black shadow-md'
                else if (s > 0) cls = 'border-gold-600 bg-gold-950 text-gold-300 font-extrabold'
                else cls = 'border-stone-400 bg-stone-700 font-bold text-stone-100'
              }
              return (
                <button
                  key={s}
                  type="button"
                  disabled={!editable}
                  onClick={() => handleStars(roundIdx, side, match.attackerIdx, s)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl border px-1.5 py-2.5 text-sm transition ${cls} ${!editable ? 'opacity-60' : ''}`}
                >
                  <span>{s}</span>
                  <Star className={`h-3 w-3 ${isSelected && s === 3 ? 'text-stone-950' : 'text-gold-400'}`} />
                </button>
              )
            })}
          </div>
          <div className="relative col-span-4">
            <PctInput
              value={match.pct}
              disabled={!editable}
              onCommit={(next) => handlePct(roundIdx, side, match.attackerIdx, next)}
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">%</span>
          </div>
        </div>
      </div>
    )
  }

  const renderRoundView = (roundIdx: number) => {
    const roundTeams = roundsFull[roundIdx]
    const rs = stats.roundBreakdown[roundIdx]
    return (
      <div>
        <div className="stone-card mb-4 flex flex-col items-center justify-between gap-3 rounded-2xl p-4 sm:mb-5 sm:flex-row">
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold-700 bg-gold-950 font-display text-lg font-black text-gold-400">
              R{roundIdx + 1}
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-100 sm:text-base">
                Vòng đấu Round {roundIdx + 1} ({perRoundMatches} lượt đánh)
              </h3>
              <p className="text-[11px] text-stone-400 sm:text-xs">
                {editable
                  ? 'Chọn đối thủ, chạm chọn số sao (0-3★) và nhập % phá hủy'
                  : 'Chế độ xem — chỉ admin/super_admin mới nhập/chỉnh sửa được kết quả'}
              </p>
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-750 bg-[#171410] px-3.5 py-2 text-xs sm:w-auto sm:justify-end sm:text-sm">
            <div className="font-bold text-gold-400">
              {data.team1Name}: <span className="text-amber-400">{rs.t1Stars}★</span> <span className="text-stone-400">({rs.t1PctSum}%)</span>
            </div>
            <span className="text-stone-600">|</span>
            <div className="font-bold text-red-400">
              {data.team2Name}: <span className="text-amber-400">{rs.t2Stars}★</span> <span className="text-stone-400">({rs.t2PctSum}%)</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {([1, 2] as const).map((side) => (
            <div key={side} className={`stone-card rounded-2xl p-3.5 sm:p-5 ${side === 1 ? 'border-t-4 border-t-gold-600' : 'border-t-4 border-t-red-700'}`}>
              <div className="mb-3.5 flex items-center justify-between border-b border-stone-750 pb-2.5">
                <h4 className={`flex items-center gap-2 text-sm font-extrabold sm:text-base ${side === 1 ? 'text-gold-400' : 'text-red-400'}`}>
                  <Swords className="h-4 w-4" />
                  Lượt đánh: {side === 1 ? data.team1Name : data.team2Name}
                </h4>
                <span className={`rounded-lg border px-2 py-1 text-xs font-semibold ${side === 1 ? 'border-gold-800 bg-gold-950/50 text-gold-300' : 'border-red-900 bg-red-950/50 text-red-300'}`}>
                  {side === 1 ? rs.t1Played : rs.t2Played}/{data.format} trận
                </span>
              </div>
              <div className="space-y-3">
                {roundTeams[side - 1].map((m) => renderMatchCard(roundIdx, side, m))}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const renderSummaryView = () => {
    let banner: React.ReactNode
    if (stats.totalPlayed === 0) {
      banner = (
        <div className="py-4 text-center">
          <span className="rounded-full bg-stone-800 px-3 py-1 text-xs font-bold uppercase text-stone-400">Chưa có dữ liệu trận đấu</span>
          <h3 className="mt-2 text-lg font-bold text-stone-300 sm:text-xl">Hãy nhập kết quả ở các Round để xem xếp hạng</h3>
        </div>
      )
    } else if (stats.winner === 1 || stats.winner === 2) {
      const w1 = stats.winner === 1
      banner = (
        <div className="py-2 text-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-gold-600/60 bg-gold-950/60 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-gold-300">
            <Trophy className="h-3.5 w-3.5" />
            {stats.totalPlayed === stats.totalMatches ? 'Đội vô địch chung cuộc' : 'Đang dẫn trước'}
          </div>
          <h3 className={`font-display text-2xl font-black tracking-wide sm:text-4xl ${w1 ? 'text-gold-400' : 'text-red-400'}`}>
            {w1 ? data.team1Name : data.team2Name}
          </h3>
          <p className="mt-1 text-xs text-stone-300 sm:text-sm">
            Đạt <strong className="text-amber-400">{w1 ? stats.totalT1Stars : stats.totalT2Stars} Sao</strong> • Trung bình{' '}
            <strong className="text-emerald-400">{w1 ? stats.t1Avg : stats.t2Avg}%</strong> (Tổng {w1 ? stats.totalT1Pct : stats.totalT2Pct}%)
          </p>
        </div>
      )
    } else {
      banner = (
        <div className="py-2 text-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-stone-600 bg-stone-800 px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-stone-300">
            Tỷ số đang hòa nhau
          </div>
          <h3 className="font-display text-xl font-black text-stone-100 sm:text-3xl">CÂN TÀI CÂN SỨC</h3>
          <p className="mt-1 text-xs text-stone-300 sm:text-sm">
            Cả hai đội đang có cùng {stats.totalT1Stars} Sao và {stats.totalT1Pct}% phá hủy
          </p>
        </div>
      )
    }

    return (
      <div className="space-y-5">
        <div className="stone-card rounded-2xl p-5 sm:p-6">{banner}</div>

        <div className="stone-card rounded-2xl p-4 sm:p-6">
          <h4 className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gold-400 sm:text-base">
            <Flag className="h-4 w-4" /> Bảng tổng hợp chi tiết qua {data.roundsCount} Round
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-stone-700 text-xs uppercase text-stone-400">
                  <th className="px-3 py-3">Vòng đấu</th>
                  <th className="px-3 py-3 text-gold-400">{data.team1Name} (Sao / %)</th>
                  <th className="px-3 py-3 text-red-400">{data.team2Name} (Sao / %)</th>
                  <th className="px-3 py-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800 text-xs sm:text-sm">
                {stats.roundBreakdown.map((r, idx) => (
                  <tr key={idx} className="transition hover:bg-stone-800/40">
                    <td className="px-3 py-3.5 font-bold text-stone-100">Round {idx + 1}</td>
                    <td className="px-3 py-3.5">
                      <span className="text-sm font-extrabold text-amber-400 sm:text-base">{r.t1Stars} ★</span>
                      <span className="ml-2 font-medium text-stone-300">{r.t1PctSum}%</span>
                      <span className="ml-1 text-xs text-stone-500">(TB {r.t1AvgPct}%)</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="text-sm font-extrabold text-amber-400 sm:text-base">{r.t2Stars} ★</span>
                      <span className="ml-2 font-medium text-stone-300">{r.t2PctSum}%</span>
                      <span className="ml-1 text-xs text-stone-500">(TB {r.t2AvgPct}%)</span>
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${r.totalPlayed === perRoundMatches ? 'bg-emerald-950 text-emerald-300' : 'bg-stone-800 text-stone-400'}`}>
                        {r.totalPlayed}/{perRoundMatches} trận
                      </span>
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-gold-700/60 bg-[#171410] font-extrabold">
                  <td className="px-3 py-4 uppercase text-gold-400">Tổng cộng ({data.roundsCount} Round)</td>
                  <td className="px-3 py-4">
                    <span className="text-base text-amber-400 sm:text-lg">{stats.totalT1Stars} ★</span>
                    <span className="ml-2 text-emerald-400">{stats.totalT1Pct}%</span>
                    <div className="text-xs font-normal text-stone-400">Trung bình: {stats.t1Avg}% / trận</div>
                  </td>
                  <td className="px-3 py-4">
                    <span className="text-base text-amber-400 sm:text-lg">{stats.totalT2Stars} ★</span>
                    <span className="ml-2 text-emerald-400">{stats.totalT2Pct}%</span>
                    <div className="text-xs font-normal text-stone-400">Trung bình: {stats.t2Avg}% / trận</div>
                  </td>
                  <td className="px-3 py-4 text-right text-gold-300">{stats.totalPlayed}/{stats.totalMatches} trận</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="stone-card rounded-2xl p-4 sm:p-6">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <h4 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-gold-400 sm:text-base">
              <Trophy className="h-4 w-4" /> Bảng xếp hạng thành tích cá nhân ({data.format * 2} tuyển thủ)
            </h4>
            <span className="text-xs text-stone-400">Xếp theo: Tổng Sao → Tổng % phá hủy</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-stone-700 text-xs uppercase text-stone-400">
                  <th className="w-12 px-3 py-2.5">Hạng</th>
                  <th className="px-3 py-2.5">Tuyển thủ</th>
                  <th className="px-3 py-2.5">Đội</th>
                  <th className="px-3 py-2.5 text-center">Số trận</th>
                  <th className="px-3 py-2.5 text-center">Trận 3★</th>
                  <th className="px-3 py-2.5 text-right">Tổng sao</th>
                  <th className="px-3 py-2.5 text-right">Tổng %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800 text-xs sm:text-sm">
                {stats.playerStats.map((p, idx) => {
                  let rankBadge: React.ReactNode = <span className="font-bold text-stone-400">#{idx + 1}</span>
                  if (idx === 0 && p.attacks > 0) rankBadge = <span className="rounded border border-gold-600/60 bg-gold-950 px-2 py-0.5 font-black text-gold-300">#1 MVP</span>
                  else if (idx === 1 && p.attacks > 0) rankBadge = <span className="font-extrabold text-stone-200">#2</span>
                  else if (idx === 2 && p.attacks > 0) rankBadge = <span className="font-extrabold text-amber-600">#3</span>
                  return (
                    <tr key={`${p.team}-${p.idx}`} className="transition hover:bg-stone-800/40">
                      <td className="px-3 py-3">{rankBadge}</td>
                      <td className="px-3 py-3 font-extrabold text-stone-100">{p.name}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded px-2 py-0.5 text-xs font-bold ${p.team === 1 ? 'border border-gold-800 bg-gold-950/60 text-gold-300' : 'border border-red-900 bg-red-950/60 text-red-300'}`}>
                          {p.teamName}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center text-stone-300">{p.attacks}/{data.roundsCount}</td>
                      <td className="px-3 py-3 text-center font-bold text-amber-300">{p.threeStars}</td>
                      <td className="px-3 py-3 text-right text-sm font-black text-amber-400 sm:text-base">{p.stars} ★</td>
                      <td className="px-3 py-3 text-right font-bold text-emerald-400">{Math.round(p.pctSum * 10) / 10}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      {/* Header phụ của trang */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="gold-shimmer font-display text-2xl font-black tracking-wide">Đấu tổ đội</h1>
          <p className="mt-1 text-sm text-stone-400">
            {data.format}vs{data.format} • {data.roundsCount} Round • {canEdit ? 'Trọng tài nhập điểm trực tiếp' : 'Xem kết quả trận đấu'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-md border border-stone-750 bg-stone-850 px-3 py-1.5 text-xs text-stone-400">
            <Shield className="h-3.5 w-3.5 text-gold-500" />
            {isSetup ? 'Đang cấu hình' : isFinished ? 'Đã kết thúc' : 'Đang thi đấu'}
          </span>
          <button
            onClick={handleCopyReport}
            disabled={busy}
            className="flex items-center gap-2 rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
          >
            <Copy className="h-4 w-4" /> Báo cáo
          </button>
          <button
            onClick={load}
            disabled={loading || busy}
            className="btn-gold flex items-center gap-2 rounded-md px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" /> Tải lại
          </button>
          {canEdit && data.status !== 'running' && (
            <button
              onClick={() => setShowReset(true)}
              disabled={busy}
              className="flex items-center gap-2 rounded-md border border-red-900 bg-red-950/60 px-3 py-1.5 text-sm text-red-300 transition hover:bg-red-950 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> Xóa giải
            </button>
          )}
        </div>
      </div>

      {/* Bảng tỷ số trực tiếp */}
      <section className="stone-card relative mb-4 overflow-hidden rounded-2xl p-4 sm:mb-5 sm:p-5">
        <div className="relative z-10 grid grid-cols-1 items-center gap-3 sm:gap-4 md:grid-cols-11">
          <div className="flex flex-col items-center rounded-xl border border-stone-750 bg-[#171410] p-2.5 text-center md:col-span-4 md:border-0 md:bg-transparent md:p-0 md:text-right">
            <div className="flex items-center gap-2">
              {stats.winner === 1 && stats.totalPlayed > 0 && (
                <span className="rounded border border-gold-600/60 bg-gold-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-300">Dẫn trước</span>
              )}
              <h2 className="text-base font-extrabold tracking-wide text-gold-400 sm:text-xl">{data.team1Name}</h2>
            </div>
            <div className="mt-1 flex items-center justify-center gap-2.5 sm:gap-3 md:justify-end">
              <div className="flex items-center gap-1 text-2xl font-black text-amber-400 sm:text-4xl">
                <span>{stats.totalT1Stars}</span>
                <Star className="h-5 w-5 text-amber-400 sm:h-7 sm:w-7" />
              </div>
              <div className="rounded-lg border border-stone-700 bg-stone-800/90 px-2.5 py-1 text-xs font-semibold text-stone-300 sm:text-sm">
                TB: <span className="font-bold text-emerald-400">{stats.t1Avg}%</span>
                <span className="ml-1 text-[11px] text-stone-500">({stats.totalT1Pct}%)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-row items-center justify-between px-2 py-1 md:col-span-3 md:flex-col md:justify-center md:py-0">
            <div className="rounded-full border border-gold-700/60 bg-[#171410] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-400 sm:text-xs">
              Tổng {data.roundsCount} Round
            </div>
            <div className="my-0.5 hidden font-display text-xl font-black text-stone-500 sm:text-3xl md:block">VS</div>
            <div className="text-xs font-medium text-stone-400">Đã nhập: {stats.totalPlayed} / {stats.totalMatches} trận</div>
          </div>

          <div className="flex flex-col items-center rounded-xl border border-stone-750 bg-[#171410] p-2.5 text-center md:col-span-4 md:border-0 md:bg-transparent md:p-0 md:text-left">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold tracking-wide text-red-400 sm:text-xl">{data.team2Name}</h2>
              {stats.winner === 2 && stats.totalPlayed > 0 && (
                <span className="rounded border border-red-800 bg-red-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">Dẫn trước</span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-center gap-2.5 sm:gap-3 md:justify-start">
              <div className="flex items-center gap-1 text-2xl font-black text-amber-400 sm:text-4xl">
                <span>{stats.totalT2Stars}</span>
                <Star className="h-5 w-5 text-amber-400 sm:h-7 sm:w-7" />
              </div>
              <div className="rounded-lg border border-stone-700 bg-stone-800/90 px-2.5 py-1 text-xs font-semibold text-stone-300 sm:text-sm">
                TB: <span className="font-bold text-emerald-400">{stats.t2Avg}%</span>
                <span className="ml-1 text-[11px] text-stone-500">({stats.totalT2Pct}%)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Đăng ký tham gia giải (không phân chia bảng) — chỉ khi setup */}
      {isSetup && (
        <section className="stone-card mb-5 rounded-2xl p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-extrabold text-gold-400 sm:text-lg">
                <Users className="h-5 w-5" />
                Đăng ký tham gia giải ({registrations.length} acc)
              </h3>
              <p className="mt-0.5 text-xs text-stone-400 sm:text-sm">
                Thành viên chỉ cần đăng ký acc tham gia — Admin sẽ sắp xếp chia đội sau. Sau khi đăng ký <strong className="text-stone-200">không thể tự hủy</strong>.
              </p>
            </div>
          </div>

          {/* Form đăng ký acc của user */}
          {(data.myAccounts ?? []).length === 0 ? (
            <p className="mb-4 rounded-xl border border-stone-800 bg-[#171410] px-4 py-3 text-xs text-stone-400 sm:text-sm">
              Bạn chưa được Admin gắn tag acc Clash of Clans nào. Hãy liên hệ Admin gắn tag trong Quản trị User để đăng ký.
            </p>
          ) : myUnregisteredAccounts.length === 0 ? (
            <p className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-800/70 bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-300 sm:text-sm">
              <UserCheck className="h-4 w-4 shrink-0" />
              Tất cả {(data.myAccounts ?? []).length} tài khoản CoC của bạn đã đăng ký tham gia giải này.
            </p>
          ) : (
            <form onSubmit={handleRegister} className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <select
                value={selectedRegTag}
                onChange={(e) => setSelectedRegTag(e.target.value)}
                className="coc-input flex-1 rounded-xl px-3 py-2.5 text-sm"
              >
                {myUnregisteredAccounts.map((acc) => (
                  <option key={acc.playerTag} value={acc.playerTag}>
                    {acc.playerName ? `${acc.playerName} (${acc.playerTag})` : acc.playerTag}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={registering || !selectedRegTag}
                className="btn-gold flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold disabled:opacity-50"
              >
                {registering ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
                Đăng ký tham gia
              </button>
            </form>
          )}

          {/* Danh sách các thành viên đã đăng ký */}
          {registrations.length === 0 ? (
            <div className="rounded-xl border border-stone-800 bg-[#171410] px-4 py-6 text-center text-xs text-stone-500 sm:text-sm">
              Chưa có thành viên nào đăng ký.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-stone-800 bg-[#171410]">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-stone-800 text-[11px] uppercase tracking-wider text-stone-400">
                    <th className="w-12 px-3 py-2.5 text-center">#</th>
                    <th className="px-3 py-2.5">Tài khoản CoC</th>
                    <th className="px-3 py-2.5">Chủ tài khoản</th>
                    {canEdit && <th className="px-3 py-2.5 text-right">Xếp nhanh / Xóa</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {registrations.map((reg, idx) => (
                    <tr key={reg.id} className={reg.isMine ? 'bg-emerald-950/15' : 'hover:bg-stone-800/30'}>
                      <td className="px-3 py-2.5 text-center font-bold text-stone-500">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <span className="font-bold text-stone-100">{reg.playerName}</span>
                        <span className="ml-2 font-mono text-[11px] text-stone-500">{reg.playerTag}</span>
                        {reg.isMine && (
                          <span className="ml-2 rounded border border-emerald-800 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Của bạn
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-stone-300">{reg.ownerName}</td>
                      {canEdit && (
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => assignToTeam(1, reg.playerName)}
                              className="rounded-md border border-gold-700/70 bg-gold-950/40 px-2 py-1 text-[11px] font-bold text-gold-300 transition hover:bg-gold-900/60"
                            >
                              + Đội 1
                            </button>
                            <button
                              type="button"
                              onClick={() => assignToTeam(2, reg.playerName)}
                              className="rounded-md border border-red-800/70 bg-red-950/40 px-2 py-1 text-[11px] font-bold text-red-300 transition hover:bg-red-900/60"
                            >
                              + Đội 2
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (confirm(`Xóa ${reg.playerName} (${reg.playerTag}) khỏi danh sách đăng ký?`)) {
                                  postAction(
                                    { action: 'removeRegistration', registrationId: reg.id },
                                    `Đã xóa ${reg.playerName} khỏi danh sách đăng ký`,
                                  ).catch(() => {})
                                }
                              }}
                              title="Xóa khỏi danh sách đăng ký"
                              className="rounded-md border border-red-900/70 p-1 text-red-400 transition hover:bg-red-950 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Cấu hình — chỉ khi setup */}
      {isSetup && (
        <section className="stone-card mb-5 rounded-2xl p-4 sm:p-6">
          <h3 className="mb-1 flex items-center gap-2 text-base font-extrabold text-gold-400 sm:text-lg">
            <Settings2 className="h-5 w-5" /> Cấu hình giải đấu
          </h3>
          <p className="mb-4 text-xs text-stone-400 sm:text-sm">
            {readOnly
              ? 'Chế độ xem cấu hình — chỉ admin/super_admin mới chỉnh sửa được.'
              : <>Chọn thể thức, số round và nhập tên đội/thành viên. Bấm <strong className="text-stone-200">Bắt đầu giải đấu</strong> thì cấu hình sẽ khóa cứng, không sửa được nữa.</>}
          </p>

          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-400">Thể thức</label>
              <div className="relative">
                <select
                  value={cfgFormat}
                  disabled={readOnly}
                  onChange={(e) => changeFormat(Number(e.target.value))}
                  className="coc-input w-full appearance-none rounded-xl px-3 py-2.5 text-sm font-bold text-gold-300 focus:outline-none"
                >
                  {FORMAT_OPTIONS.map((n) => (
                    <option key={n} value={n}>{n}vs{n}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-400">Số round (tối đa {MAX_ROUNDS})</label>
              <div className="relative">
                <select
                  value={cfgRounds}
                  disabled={readOnly}
                  onChange={(e) => setCfgRounds(Number(e.target.value))}
                  className="coc-input w-full appearance-none rounded-xl px-3 py-2.5 text-sm font-bold text-gold-300 focus:outline-none"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>{n} Round</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-gold-800/70 bg-[#171410] p-4">
              <label className="mb-1 block text-xs font-bold uppercase text-gold-400">Tên đội 1</label>
              <input
                type="text"
                value={cfgTeam1Name}
                disabled={readOnly}
                onChange={(e) => setCfgTeam1Name(e.target.value)}
                className="coc-input mb-3 w-full rounded-xl px-3 py-2 text-sm font-bold text-stone-100 focus:outline-none"
              />
              <div className="space-y-2">
                {cfgTeam1.map((name, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-6 text-xs font-bold text-stone-400">#{i + 1}</span>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={name}
                      onChange={(e) => setCfgTeam1((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
                      placeholder={`Thành viên 1.${i + 1}`}
                      className="coc-input flex-1 rounded-xl px-3 py-2 text-sm text-stone-100 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-red-900/70 bg-[#171410] p-4">
              <label className="mb-1 block text-xs font-bold uppercase text-red-400">Tên đội 2</label>
              <input
                type="text"
                value={cfgTeam2Name}
                disabled={readOnly}
                onChange={(e) => setCfgTeam2Name(e.target.value)}
                className="coc-input mb-3 w-full rounded-xl px-3 py-2 text-sm font-bold text-stone-100 focus:outline-none"
              />
              <div className="space-y-2">
                {cfgTeam2.map((name, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-6 text-xs font-bold text-stone-400">#{i + 1}</span>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={name}
                      onChange={(e) => setCfgTeam2((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
                      placeholder={`Thành viên 2.${i + 1}`}
                      className="coc-input flex-1 rounded-xl px-3 py-2 text-sm text-stone-100 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {canEdit && (
          <div className="mt-6 flex flex-col gap-2.5 border-t border-stone-750 pt-4 sm:flex-row sm:justify-end">
            <button
              onClick={handleSaveConfig}
              disabled={busy}
              className="flex items-center justify-center gap-2 rounded-xl border border-stone-600 bg-stone-800 px-5 py-2.5 text-sm font-semibold text-stone-200 transition hover:bg-stone-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Lưu cấu hình
            </button>
            <button
              onClick={() => setShowStartConfirm(true)}
              disabled={busy}
              className="btn-gold flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> Bắt đầu giải đấu (khóa cấu hình)
            </button>
          </div>
          )}
        </section>
      )}

      {/* Tabs Round */}
      {!isSetup && (
        <nav className="mb-4 sm:mb-5">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-stone-750 bg-[#171410] p-1.5 sm:grid-cols-4" style={{ gridTemplateColumns: `repeat(${Math.min(data.roundsCount + 1, 6)}, minmax(0,1fr))` }}>
            {Array.from({ length: data.roundsCount }).map((_, r) => {
              const count = stats.roundBreakdown[r]?.totalPlayed ?? 0
              const active = activeTab === r
              return (
                <button
                  key={r}
                  onClick={() => setActiveTab(r)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'btn-gold shadow-lg'
                      : 'text-stone-400 hover:bg-stone-800/70 hover:text-white'
                  }`}
                >
                  <Flame className="h-4 w-4" /> Round {r + 1}
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] ${count === perRoundMatches ? 'bg-emerald-950 font-bold text-emerald-300' : active ? 'bg-stone-900/30 text-stone-800' : 'bg-stone-800 text-stone-300'}`}>
                    {count}/{perRoundMatches}
                  </span>
                </button>
              )
            })}
            <button
              onClick={() => setActiveTab(summaryTab)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-bold transition sm:text-sm ${
                activeTab === summaryTab
                  ? 'btn-gold shadow-lg'
                  : 'text-stone-400 hover:bg-stone-800/70 hover:text-white'
              }`}
            >
              <Trophy className="h-4 w-4 text-gold-400" /> Tổng kết
            </button>
          </div>
        </nav>
      )}

      <main>
        {isSetup ? (
          <div className="stone-card rounded-2xl p-10 text-center text-stone-400">
            <Shield className="mx-auto mb-3 h-10 w-10 text-gold-600" />
            {canEdit ? (
              <>
                <p className="font-semibold text-stone-300">Hoàn tất cấu hình bên trên rồi bấm “Bắt đầu giải đấu”.</p>
                <p className="mt-1 text-sm">Sau khi bắt đầu, tên đội/thành viên sẽ bị khóa cứng; chỉ còn nhập điểm các trận.</p>
              </>
            ) : (
              <>
                <p className="font-semibold text-stone-300">Giải đấu đang ở bước cấu hình.</p>
                <p className="mt-1 text-sm">Admin sẽ cấu hình đội/thành viên và bắt đầu giải. Bạn xem được toàn bộ dữ liệu tại đây.</p>
              </>
            )}
          </div>
        ) : activeTab === summaryTab ? (
          renderSummaryView()
        ) : (
          renderRoundView(activeTab)
        )}
      </main>

      {/* Kết thúc giải */}
      {canEdit && data.status === 'running' && (
        <div className="mt-6 flex justify-end">
          <button
            onClick={async () => {
              if (confirm('Kết thúc giải đấu? Sau đó sẽ không nhập điểm được nữa.')) {
                await postAction({ action: 'finish' }, 'Đã kết thúc giải đấu').catch(() => {})
              }
            }}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl border border-stone-600 bg-stone-800 px-4 py-2.5 text-sm font-semibold text-stone-200 transition hover:bg-stone-700 disabled:opacity-50"
          >
            <Flag className="h-4 w-4" /> Kết thúc giải
          </button>
        </div>
      )}

      {isFinished && (
        <p className="mt-4 text-center text-xs text-stone-500">
          {canEdit ? 'Giải đã kết thúc. Bấm “Xóa giải” ở trên để bắt đầu giải mới.' : 'Giải đã kết thúc.'}
        </p>
      )}

      {/* Modal xác nhận bắt đầu */}
      {canEdit && showStartConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setShowStartConfirm(false)}>
          <div className="stone-card w-full max-w-md rounded-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-700 bg-gold-950 text-gold-400">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-stone-100">Bắt đầu giải đấu?</h3>
                <p className="mt-1 text-sm text-stone-400">
                  Thể thức {cfgFormat}vs{cfgFormat} • {cfgRounds} Round<br />
                  {cfgTeam1Name} vs {cfgTeam2Name}
                </p>
              </div>
            </div>
            <p className="mb-5 text-sm text-red-300">
              Sau khi bắt đầu, cấu hình sẽ bị <strong>khóa cứng</strong> và không sửa được tên đội/thành viên nữa. Hãy chắc chắn đã lưu cấu hình.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowStartConfirm(false)} className="rounded-md border border-stone-700 px-4 py-2 text-sm text-stone-300 transition hover:bg-stone-800">
                Hủy
              </button>
              <button
                onClick={async () => {
                  setShowStartConfirm(false)
                  try {
                    await postAction(
                      {
                        action: 'start',
                        format: cfgFormat,
                        roundsCount: cfgRounds,
                        team1Name: cfgTeam1Name,
                        team2Name: cfgTeam2Name,
                        team1: cfgTeam1,
                        team2: cfgTeam2,
                      },
                      'Đã bắt đầu giải đấu!',
                    )
                  } catch { /* toast đã báo lỗi */ }
                }}
                disabled={busy}
                className="btn-gold flex items-center gap-2 rounded-md px-4 py-2 text-sm disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Bắt đầu ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xóa giải */}
      {canEdit && showReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setShowReset(false)}>
          <div className="stone-card w-full max-w-md rounded-2xl p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-red-800 bg-red-950/60 text-red-400">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="mb-2 text-lg font-extrabold text-stone-100">Xóa toàn bộ giải đấu hiện tại?</h3>
            <p className="mb-5 text-sm text-stone-400">
              Toàn bộ cấu hình và điểm số sẽ bị xóa để bắt đầu giải mới. Hành động này không hoàn tác được.
            </p>
            <div className="flex justify-center gap-3">
              <button onClick={() => setShowReset(false)} className="flex items-center gap-2 rounded-md border border-stone-700 px-4 py-2 text-sm text-stone-300 transition hover:bg-stone-800">
                <X className="h-4 w-4" /> Đóng
              </button>
              <button
                onClick={async () => {
                  setShowReset(false)
                  await postAction({ action: 'reset' }, 'Đã xóa giải đấu, sẵn sàng giải mới!').catch(() => {})
                }}
                disabled={busy}
                className="flex items-center gap-2 rounded-md bg-red-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> Xóa giải đấu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
