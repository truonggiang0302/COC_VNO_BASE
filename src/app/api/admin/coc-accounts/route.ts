import { NextResponse } from 'next/server'
import { getCaller, requireAdmin, supabaseAdmin } from '@/utils/supabase/admin'
import { normalizeCocTag } from '@/lib/coc'

export const dynamic = 'force-dynamic'

// GET – Lấy danh sách tất cả tag CoC đã gắn cho các user
export async function GET() {
  const caller = await getCaller()
  if (!caller) {
    return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  }

  const { data, error } = await supabaseAdmin
    .from('user_coc_accounts')
    .select('id, user_id, player_tag, note, created_at')
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json(data ?? [])
}

// POST – Gắn thêm 1 player_tag cho user (chỉ admin / super_admin)
export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const body = await request.json()
    const userId = typeof body.userId === 'string' ? body.userId : ''
    const rawTag = typeof body.playerTag === 'string' ? body.playerTag : ''
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null

    if (!userId) {
      return NextResponse.json({ error: 'Thiếu userId' }, { status: 400 })
    }
    const playerTag = normalizeCocTag(rawTag)
    if (!playerTag || playerTag.length < 4 || !/^#[A-Z0-9]+$/.test(playerTag)) {
      return NextResponse.json({ error: 'Tag không hợp lệ (ví dụ: #9LR8C8P2C)' }, { status: 400 })
    }

    const { data, error } = await supabaseAdmin
      .from('user_coc_accounts')
      .insert({ user_id: userId, player_tag: playerTag, note })
      .select('id, user_id, player_tag, note, created_at')
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: `Tag ${playerTag} đã được gắn cho tài khoản khác` },
          { status: 409 },
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, account: data })
  } catch (err) {
    console.error('POST coc-accounts error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}

// DELETE – Gỡ 1 player_tag khỏi user (chỉ admin / super_admin)
export async function DELETE(request: Request) {
  const auth = await requireAdmin()
  if (auth.errorResponse) return auth.errorResponse

  try {
    const body = await request.json()
    const id = Number(body.id)
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Thiếu id hợp lệ' }, { status: 400 })
    }

    const { error } = await supabaseAdmin
      .from('user_coc_accounts')
      .delete()
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE coc-accounts error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}
