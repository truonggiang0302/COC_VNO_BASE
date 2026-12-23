import { NextResponse } from 'next/server'
import { requireAdmin, supabaseAdmin } from '@/utils/supabase/admin'
import { fetchClanData, getMemberLeagueDisplay, normalizeCocTag } from '@/lib/coc'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const body = await request.json()
    const action = typeof body.action === 'string' ? body.action : ''

    if (action === 'createGroup') {
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      const minRank = Number(body.minRank)
      const maxRank = Number(body.maxRank)

      if (!name) return NextResponse.json({ error: 'Vui lòng nhập tên bảng' }, { status: 400 })
      if (!Number.isInteger(minRank) || !Number.isInteger(maxRank) || minRank < 0 || maxRank < minRank) {
        return NextResponse.json({ error: 'Khoảng rank không hợp lệ (Rank đến phải >= Rank từ)' }, { status: 400 })
      }

      const { data, error } = await supabaseAdmin
        .from('rank_groups')
        .insert({ name, min_rank: minRank, max_rank: maxRank })
        .select('id, name, min_rank, max_rank, is_closed, winner_entry_id')
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ ok: true, group: data })
    }

    if (action === 'toggleClose') {
      const groupId = Number(body.groupId)
      const isClosed = Boolean(body.isClosed)
      if (!Number.isInteger(groupId) || groupId <= 0) {
        return NextResponse.json({ error: 'groupId không hợp lệ' }, { status: 400 })
      }
      const { error } = await supabaseAdmin
        .from('rank_groups')
        .update({ is_closed: isClosed, updated_at: new Date().toISOString() })
        .eq('id', groupId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ ok: true })
    }

    if (action === 'deleteGroup') {
      const groupId = Number(body.groupId)
      if (!Number.isInteger(groupId) || groupId <= 0) {
        return NextResponse.json({ error: 'groupId không hợp lệ' }, { status: 400 })
      }
      const { error } = await supabaseAdmin.from('rank_groups').delete().eq('id', groupId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ ok: true })
    }

    if (action === 'removeEntry') {
      const entryId = Number(body.entryId)
      if (!Number.isInteger(entryId) || entryId <= 0) {
        return NextResponse.json({ error: 'entryId không hợp lệ' }, { status: 400 })
      }
      // Nếu entry đang là người thắng thì xóa winner_entry_id trước
      await supabaseAdmin
        .from('rank_groups')
        .update({ winner_entry_id: null, updated_at: new Date().toISOString() })
        .eq('winner_entry_id', entryId)

      const { error } = await supabaseAdmin.from('rank_entries').delete().eq('id', entryId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ ok: true })
    }

    if (action === 'setWinner') {
      const groupId = Number(body.groupId)
      const winnerEntryId = body.winnerEntryId === null ? null : Number(body.winnerEntryId)
      if (!Number.isInteger(groupId) || groupId <= 0) {
        return NextResponse.json({ error: 'groupId không hợp lệ' }, { status: 400 })
      }
      const { error } = await supabaseAdmin
        .from('rank_groups')
        .update({
          winner_entry_id: winnerEntryId,
          is_closed: winnerEntryId !== null ? true : undefined,
          updated_at: new Date().toISOString(),
        })
        .eq('id', groupId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ ok: true })
    }

    if (action === 'sync') {
      const clanResult = await fetchClanData({ forceRefresh: true })
      if (!clanResult.clan?.memberList) {
        return NextResponse.json(
          { error: clanResult.error || 'Không đồng bộ được dữ liệu từ CoC API' },
          { status: 502 },
        )
      }

      const { data: entries } = await supabaseAdmin
        .from('rank_entries')
        .select('id, player_tag')

      const memberMap = new Map(
        clanResult.clan.memberList.map((m) => [normalizeCocTag(m.tag), m]),
      )

      const now = new Date().toISOString()
      let updatedCount = 0
      for (const entry of entries ?? []) {
        const m = memberMap.get(normalizeCocTag(entry.player_tag as string))
        if (!m) continue
        const league = getMemberLeagueDisplay(m)
        const { error } = await supabaseAdmin
          .from('rank_entries')
          .update({
            player_name: m.name,
            rank_level: league.level,
            rank_name: league.name,
            rank_icon: league.icon,
            trophies: m.trophies,
            updated_at: now,
          })
          .eq('id', entry.id)
        if (!error) updatedCount++
      }

      return NextResponse.json({ ok: true, updatedCount })
    }

    return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 })
  } catch (err) {
    console.error('POST /api/rank/admin error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}
