import { NextResponse } from 'next/server'
import { getCaller, supabaseAdmin } from '@/utils/supabase/admin'
import {
  fetchClanData,
  getMemberLeagueDisplay,
  normalizeCocTag,
  type CocMember,
} from '@/lib/coc'

export const dynamic = 'force-dynamic'

interface RankGroupRow {
  id: number
  name: string
  min_rank: number
  max_rank: number
  is_closed: boolean
  winner_entry_id: number | null
  created_at: string
}

interface RankEntryRow {
  id: number
  group_id: number
  user_id: string
  player_tag: string
  player_name: string
  rank_level: number | null
  rank_name: string | null
  rank_icon: string | null
  trophies: number
  updated_at: string
  profiles?: { name?: string | null; email?: string | null } | null
}

function buildMemberMap(members: CocMember[] | undefined): Map<string, CocMember> {
  const map = new Map<string, CocMember>()
  ;(members ?? []).forEach((m) => map.set(normalizeCocTag(m.tag), m))
  return map
}

export async function GET() {
  const caller = await getCaller()
  if (!caller) {
    return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  }

  const isAdmin = caller.role === 'admin' || caller.role === 'super_admin'

  try {
    const [groupsRes, entriesRes, myAccountsRes, clanResult] = await Promise.all([
      supabaseAdmin
        .from('rank_groups')
        .select('id, name, min_rank, max_rank, is_closed, winner_entry_id, created_at')
        .order('min_rank', { ascending: true })
        .order('id', { ascending: true }),
      supabaseAdmin
        .from('rank_entries')
        .select('id, group_id, user_id, player_tag, player_name, rank_level, rank_name, rank_icon, trophies, updated_at, profiles:user_id ( name, email )')
        .order('trophies', { ascending: false })
        .order('id', { ascending: true }),
      supabaseAdmin
        .from('user_coc_accounts')
        .select('id, player_tag')
        .eq('user_id', caller.id)
        .order('created_at', { ascending: true }),
      fetchClanData(),
    ])

    if (groupsRes.error) {
      return NextResponse.json({ error: groupsRes.error.message }, { status: 400 })
    }
    if (entriesRes.error) {
      return NextResponse.json({ error: entriesRes.error.message }, { status: 400 })
    }

    const groups = (groupsRes.data ?? []) as RankGroupRow[]
    const entries = (entriesRes.data ?? []) as unknown as RankEntryRow[]
    const memberList = clanResult.clan?.memberList ?? []
    const memberMap = buildMemberMap(memberList)

    // Lấy danh sách các mức rank duy nhất từ tất cả thành viên trong Clan (hiển thị tên rank)
    const rankMap = new Map<number, { level: number; name: string; icon: string | null }>()
    memberList.forEach((m) => {
      const league = getMemberLeagueDisplay(m)
      if (league.level !== null && !rankMap.has(league.level)) {
        rankMap.set(league.level, {
          level: league.level,
          name: league.name,
          icon: league.icon,
        })
      }
    })
    const availableRanks = Array.from(rankMap.values()).sort((a, b) => a.level - b.level)
    const getRankLabel = (level: number) => rankMap.get(level)?.name ?? `Rank ${level}`

    // Xác định các bảng mà user hiện tại có ít nhất 1 acc tham gia
    const myGroupIds = new Set<number>()
    const registeredGroupByTag = new Map<string, number>()
    entries.forEach((e) => {
      const tag = normalizeCocTag(e.player_tag)
      registeredGroupByTag.set(tag, e.group_id)
      if (e.user_id === caller.id) {
        myGroupIds.add(e.group_id)
      }
    })

    // Làm giàu danh sách acc của user hiện tại bằng số cúp / rank mới nhất từ cache CoC
    const myAccounts = (myAccountsRes.data ?? []).map((acc) => {
      const tag = normalizeCocTag(acc.player_tag as string)
      const member = memberMap.get(tag)
      const league = member ? getMemberLeagueDisplay(member) : null
      return {
        playerTag: tag,
        playerName: member?.name ?? null,
        inClan: Boolean(member),
        rankLevel: league?.level ?? null,
        rankName: league?.name ?? null,
        rankIcon: league?.icon ?? null,
        trophies: member?.trophies ?? null,
        registeredGroupId: registeredGroupByTag.get(tag) ?? null,
      }
    })

    // Admin thấy toàn bộ bảng + chi tiết thành viên.
    // User thường chỉ thấy chi tiết những bảng có acc của mình tham gia.
    const groupsPayload = groups.map((g) => {
      const groupEntries = entries.filter((e) => e.group_id === g.id)
      const canView = isAdmin || myGroupIds.has(g.id)
      return {
        id: g.id,
        name: g.name,
        minRank: g.min_rank,
        maxRank: g.max_rank,
        minRankName: getRankLabel(g.min_rank),
        maxRankName: getRankLabel(g.max_rank),
        isClosed: g.is_closed,
        winnerEntryId: g.winner_entry_id,
        entryCount: groupEntries.length,
        canView,
        entries: canView
          ? groupEntries.map((e) => {
              const live = memberMap.get(normalizeCocTag(e.player_tag))
              const liveLeague = live ? getMemberLeagueDisplay(live) : null
              const owner = e.profiles
              return {
                id: e.id,
                groupId: e.group_id,
                userId: e.user_id,
                ownerName: owner?.name?.trim() || owner?.email || 'Không rõ',
                playerTag: normalizeCocTag(e.player_tag),
                playerName: live?.name ?? e.player_name,
                rankLevel: liveLeague?.level ?? e.rank_level,
                rankName: liveLeague?.name ?? e.rank_name,
                rankIcon: liveLeague?.icon ?? e.rank_icon,
                trophies: live?.trophies ?? e.trophies,
                updatedAt: e.updated_at,
                isMine: e.user_id === caller.id,
              }
            }).sort((a, b) => b.trophies - a.trophies)
          : [],
      }
    })

    return NextResponse.json({
      isAdmin,
      updatedAt: clanResult.updatedAt,
      stale: clanResult.stale,
      groups: groupsPayload,
      myAccounts,
      availableRanks,
    })
  } catch (err) {
    console.error('GET /api/rank error:', err)
    return NextResponse.json({ error: 'Lỗi tải dữ liệu giải Rank' }, { status: 500 })
  }
}

// POST – Thành viên đăng ký 1 acc CoC vào 1 bảng Rank (không cho tự hủy sau khi đăng ký)
export async function POST(request: Request) {
  const caller = await getCaller()
  if (!caller) {
    return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const groupId = Number(body.groupId)
    const playerTag = normalizeCocTag(typeof body.playerTag === 'string' ? body.playerTag : '')

    if (!Number.isInteger(groupId) || groupId <= 0) {
      return NextResponse.json({ error: 'Bảng đấu không hợp lệ' }, { status: 400 })
    }
    if (!playerTag) {
      return NextResponse.json({ error: 'Vui lòng chọn tài khoản CoC muốn đăng ký' }, { status: 400 })
    }

    // Kiểm tra acc này có đúng là được gắn cho user hiện tại không
    const { data: ownership } = await supabaseAdmin
      .from('user_coc_accounts')
      .select('id')
      .eq('user_id', caller.id)
      .eq('player_tag', playerTag)
      .maybeSingle()

    if (!ownership) {
      return NextResponse.json(
        { error: `Tài khoản ${playerTag} chưa được Admin gắn cho bạn` },
        { status: 403 },
      )
    }

    // Lấy thông tin bảng đấu
    const { data: group } = await supabaseAdmin
      .from('rank_groups')
      .select('id, name, min_rank, max_rank, is_closed')
      .eq('id', groupId)
      .maybeSingle()

    if (!group) {
      return NextResponse.json({ error: 'Không tìm thấy bảng đấu' }, { status: 404 })
    }
    if (group.is_closed) {
      return NextResponse.json({ error: `${group.name} đã đóng đăng ký` }, { status: 400 })
    }

    // Kiểm tra acc đã đăng ký ở bảng nào chưa
    const { data: existing } = await supabaseAdmin
      .from('rank_entries')
      .select('id, group_id')
      .eq('player_tag', playerTag)
      .maybeSingle()

    if (existing) {
      return NextResponse.json(
        { error: `Tài khoản ${playerTag} đã đăng ký tham gia giải Rank rồi (liên hệ Admin nếu cần thay đổi)` },
        { status: 409 },
      )
    }

    // Lấy dữ liệu thành viên từ CoC API cache để kiểm tra mức rank
    const clanResult = await fetchClanData()
    const memberMap = buildMemberMap(clanResult.clan?.memberList)
    const member = memberMap.get(playerTag)

    if (!member) {
      return NextResponse.json(
        { error: `Không tìm thấy ${playerTag} trong Clan hiện tại. Hãy kiểm tra lại hoặc nhờ Admin đồng bộ Clan.` },
        { status: 400 },
      )
    }

    const league = getMemberLeagueDisplay(member)
    if (league.level === null) {
      return NextResponse.json(
        { error: `Không xác định được mức rank hiện tại của ${member.name} (${league.name})` },
        { status: 400 },
      )
    }

    if (league.level < group.min_rank || league.level > group.max_rank) {
      return NextResponse.json(
        {
          error: `Mức rank không phù hợp! Acc ${member.name} đang ở Rank ${league.level} (${league.name}), còn ${group.name} chỉ nhận Rank ${group.min_rank} → ${group.max_rank}.`,
        },
        { status: 400 },
      )
    }

    const { error: insErr } = await supabaseAdmin.from('rank_entries').insert({
      group_id: groupId,
      user_id: caller.id,
      player_tag: playerTag,
      player_name: member.name,
      rank_level: league.level,
      rank_name: league.name,
      rank_icon: league.icon,
      trophies: member.trophies,
      updated_at: new Date().toISOString(),
    })

    if (insErr) {
      if (insErr.code === '23505') {
        return NextResponse.json(
          { error: `Tài khoản ${playerTag} đã được đăng ký trước đó` },
          { status: 409 },
        )
      }
      return NextResponse.json({ error: insErr.message }, { status: 400 })
    }

    return NextResponse.json({
      ok: true,
      message: `Đã đăng ký ${member.name} (${playerTag}) vào ${group.name}!`,
    })
  } catch (err) {
    console.error('POST /api/rank error:', err)
    return NextResponse.json({ error: 'Lỗi đăng ký giải Rank' }, { status: 500 })
  }
}
