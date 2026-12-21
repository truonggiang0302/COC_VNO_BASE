import { createClient as createServerSupabase } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/utils/supabase/admin'

export const dynamic = 'force-dynamic'

const ALLOWED_FORMATS = [2, 3, 5, 6, 8, 10]
const MAX_ROUNDS = 5

type BattleStatus = 'setup' | 'running' | 'finished'

interface BattleStateRow {
  status: BattleStatus
  format: number
  rounds: number
  team1_name: string
  team2_name: string
  team1: string[]
  team2: string[]
}

interface MatchRow {
  round: number
  side: number
  attacker_idx: number
  defender_idx: number
  stars: number | null
  pct: number | string | null
}

function defaultTeamNames(n: number, prefix: string): string[] {
  return Array.from({ length: n }, (_, i) => `${prefix} ${i + 1}`)
}

function normalizeNames(input: unknown, n: number, fallbackPrefix: string): string[] {
  const fallback = defaultTeamNames(n, fallbackPrefix)
  if (!Array.isArray(input)) return fallback
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const v = typeof input[i] === 'string' ? (input[i] as string).trim() : ''
    out.push(v || fallback[i])
  }
  return out
}

function normalizePct(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const num = typeof v === 'number' ? v : parseFloat(String(v))
  if (Number.isNaN(num)) return null
  return Math.round(Math.min(100, Math.max(0, num)) * 10) / 10
}

async function getProfile() {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .single()
  // Chưa có dòng profiles vẫn coi là user thường (viewer) — khớp Header
  return { id: user.id, role: (profile?.role as string | undefined) ?? 'viewer' }
}

function isAdminProfile(profile: { role: string } | null): boolean {
  return profile?.role === 'admin' || profile?.role === 'super_admin'
}

async function getState(): Promise<BattleStateRow | null> {
  const { data, error } = await supabaseAdmin
    .from('team_battle_state')
    .select('status, format, rounds, team1_name, team2_name, team1, team2')
    .eq('id', 1)
    .maybeSingle()
  if (error) throw error
  return (data as BattleStateRow | null) ?? null
}

function defaultStateRow(): BattleStateRow {
  return {
    status: 'setup',
    format: 5,
    rounds: 3,
    team1_name: 'BẢNG 1',
    team2_name: 'BẢNG 2',
    team1: defaultTeamNames(5, 'Thành viên 1.'),
    team2: defaultTeamNames(5, 'Thành viên 2.'),
  }
}

async function ensureState(): Promise<BattleStateRow> {
  const existing = await getState()
  if (existing) return existing

  const initial: BattleStateRow & { id: number } = { id: 1, ...defaultStateRow() }
  const { data, error } = await supabaseAdmin
    .from('team_battle_state')
    .upsert(initial, { onConflict: 'id' })
    .select('status, format, rounds, team1_name, team2_name, team1, team2')
    .single()
  if (error) throw error
  return data as BattleStateRow
}

async function loadPayload(canEdit = false) {
  // User thường chỉ xem: chưa có giải thì trả payload mặc định trong bộ nhớ,
  // không INSERT dòng state mới (GET không được ghi dữ liệu).
  const existing = await getState()
  const state = existing ?? (canEdit ? await ensureState() : defaultStateRow())
  const { data: matches, error } = await supabaseAdmin
    .from('team_battle_matches')
    .select('round, side, attacker_idx, defender_idx, stars, pct')
    .order('round')
    .order('side')
    .order('attacker_idx')
  if (error) throw error

  return {
    status: state.status,
    format: state.format,
    roundsCount: state.rounds,
    team1Name: state.team1_name,
    team2Name: state.team2_name,
    team1: state.team1 ?? [],
    team2: state.team2 ?? [],
    matches: ((matches ?? []) as MatchRow[]).map((m) => ({
      round: m.round,
      side: m.side,
      attackerIdx: m.attacker_idx,
      defenderIdx: m.defender_idx,
      stars: m.stars,
      pct: m.pct === null ? null : Number(m.pct),
    })),
    canEdit,
  }
}

export async function GET() {
  // Xem dữ liệu: mọi user đã đăng nhập (viewer/admin/super_admin) đều được xem.
  const profile = await getProfile()
  if (!profile) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })

  try {
    return NextResponse.json(await loadPayload(isAdminProfile(profile)))
  } catch (err) {
    console.error('Get team battle error:', err)
    return NextResponse.json({ error: 'Lỗi tải dữ liệu giải đấu' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  // Sửa dữ liệu: chỉ admin/super_admin (viewer gọi POST luôn bị 403).
  const profile = await getProfile()
  if (!isAdminProfile(profile)) return NextResponse.json({ error: 'Chỉ admin/super_admin mới có quyền thao tác' }, { status: 403 })

  try {
    const body = await request.json().catch(() => ({}))
    const action = typeof body.action === 'string' ? body.action : ''
    const state = await ensureState()

    if (action === 'reset') {
      if (state.status === 'running') {
        return NextResponse.json({ error: 'Giải đang diễn ra, không thể xóa. Hãy kết thúc giải trước.' }, { status: 400 })
      }
      const { error: delMatches } = await supabaseAdmin.from('team_battle_matches').delete().neq('id', 0)
      if (delMatches) throw delMatches
      const { error: delState } = await supabaseAdmin.from('team_battle_state').delete().eq('id', 1)
      if (delState) throw delState
      return NextResponse.json({ ok: true, ...(await loadPayload(true)) })
    }

    if (action === 'saveConfig') {
      if (state.status !== 'setup') {
        return NextResponse.json({ error: 'Giải đã bắt đầu/kết thúc, cấu hình đã khóa cứng' }, { status: 400 })
      }
      const format = Number(body.format)
      const roundsCount = Number(body.roundsCount)
      if (!ALLOWED_FORMATS.includes(format)) {
        return NextResponse.json({ error: 'Thể thức không hợp lệ' }, { status: 400 })
      }
      if (!Number.isInteger(roundsCount) || roundsCount < 1 || roundsCount > MAX_ROUNDS) {
        return NextResponse.json({ error: `Số round phải từ 1 đến ${MAX_ROUNDS}` }, { status: 400 })
      }
      const team1Name = typeof body.team1Name === 'string' && body.team1Name.trim() ? body.team1Name.trim() : 'BẢNG 1'
      const team2Name = typeof body.team2Name === 'string' && body.team2Name.trim() ? body.team2Name.trim() : 'BẢNG 2'
      const team1 = normalizeNames(body.team1, format, 'Thành viên 1.')
      const team2 = normalizeNames(body.team2, format, 'Thành viên 2.')

      const { error } = await supabaseAdmin
        .from('team_battle_state')
        .update({ format, rounds: roundsCount, team1_name: team1Name, team2_name: team2Name, team1, team2, updated_at: new Date().toISOString() })
        .eq('id', 1)
      if (error) throw error
      return NextResponse.json({ ok: true, ...(await loadPayload(true)) })
    }

    if (action === 'start') {
      if (state.status !== 'setup') {
        return NextResponse.json({ error: 'Giải đã bắt đầu hoặc đã kết thúc' }, { status: 400 })
      }
      const updateRow: Record<string, unknown> = {
        status: 'running',
        updated_at: new Date().toISOString(),
      }
      // Hỗ trợ gửi kèm cấu hình để lưu + bắt đầu trong 1 request duy nhất
      if (body.format !== undefined && body.roundsCount !== undefined) {
        const format = Number(body.format)
        const roundsCount = Number(body.roundsCount)
        if (!ALLOWED_FORMATS.includes(format)) {
          return NextResponse.json({ error: 'Thể thức không hợp lệ' }, { status: 400 })
        }
        if (!Number.isInteger(roundsCount) || roundsCount < 1 || roundsCount > MAX_ROUNDS) {
          return NextResponse.json({ error: `Số round phải từ 1 đến ${MAX_ROUNDS}` }, { status: 400 })
        }
        updateRow.format = format
        updateRow.rounds = roundsCount
        updateRow.team1_name = typeof body.team1Name === 'string' && body.team1Name.trim() ? body.team1Name.trim() : 'BẢNG 1'
        updateRow.team2_name = typeof body.team2Name === 'string' && body.team2Name.trim() ? body.team2Name.trim() : 'BẢNG 2'
        updateRow.team1 = normalizeNames(body.team1, format, 'Thành viên 1.')
        updateRow.team2 = normalizeNames(body.team2, format, 'Thành viên 2.')
      }
      const { error } = await supabaseAdmin
        .from('team_battle_state')
        .update(updateRow)
        .eq('id', 1)
      if (error) throw error
      return NextResponse.json({ ok: true, ...(await loadPayload(true)) })
    }

    if (action === 'finish') {
      if (state.status !== 'running') {
        return NextResponse.json({ error: 'Giải chưa bắt đầu' }, { status: 400 })
      }
      const { error } = await supabaseAdmin
        .from('team_battle_state')
        .update({ status: 'finished', updated_at: new Date().toISOString() })
        .eq('id', 1)
      if (error) throw error
      return NextResponse.json({ ok: true, ...(await loadPayload(true)) })
    }

    if (action === 'match') {
      if (state.status !== 'running') {
        return NextResponse.json({ error: 'Giải chưa bắt đầu hoặc đã kết thúc, không nhập được điểm' }, { status: 400 })
      }
      const round = Number(body.round)
      const side = Number(body.side)
      const attackerIdx = Number(body.attackerIdx)
      const defenderIdx = Number(body.defenderIdx)
      const clear = body.clear === true

      if (!Number.isInteger(round) || round < 0 || round >= state.rounds) {
        return NextResponse.json({ error: 'Round không hợp lệ' }, { status: 400 })
      }
      if (side !== 1 && side !== 2) return NextResponse.json({ error: 'Đội tấn công không hợp lệ' }, { status: 400 })
      if (!Number.isInteger(attackerIdx) || attackerIdx < 0 || attackerIdx >= state.format) {
        return NextResponse.json({ error: 'Người tấn công không hợp lệ' }, { status: 400 })
      }
      if (!Number.isInteger(defenderIdx) || defenderIdx < 0 || defenderIdx >= state.format) {
        return NextResponse.json({ error: 'Đối thủ không hợp lệ' }, { status: 400 })
      }

      let stars: number | null = null
      let pct: number | null = null
      if (!clear) {
        stars = body.stars === null || body.stars === undefined || body.stars === '' ? null : Number(body.stars)
        if (stars !== null && (!Number.isInteger(stars) || stars < 0 || stars > 3)) {
          return NextResponse.json({ error: 'Số sao phải từ 0 đến 3' }, { status: 400 })
        }
        pct = normalizePct(body.pct)
        if (stars === 3) pct = 100
        else if (stars === 0 && pct === 100) pct = 0
        if (pct === 100) stars = 3
        else if (stars === null && pct !== null) stars = pct >= 50 ? 1 : 0
      }

      const row = {
        round,
        side,
        attacker_idx: attackerIdx,
        defender_idx: defenderIdx,
        stars,
        pct,
        updated_at: new Date().toISOString(),
      }
      const { error } = await supabaseAdmin
        .from('team_battle_matches')
        .upsert(row, { onConflict: 'round,side,attacker_idx' })
      if (error) throw error
      return NextResponse.json({
        ok: true,
        match: {
          round,
          side,
          attackerIdx,
          defenderIdx,
          stars,
          pct,
        },
      })
    }

    return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 })
  } catch (err) {
    console.error('Team battle action error:', err)
    return NextResponse.json({ error: 'Lỗi xử lý giải đấu' }, { status: 500 })
  }
}
