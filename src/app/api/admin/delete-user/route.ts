import { NextResponse } from 'next/server'
import { requireAdmin, supabaseAdmin } from '@/utils/supabase/admin'

// POST – Xóa tài khoản user (auth.users + profile, cascade lucky_picks)
export async function POST(request: Request) {
  try {
    const auth = await requireAdmin()
    if (auth.errorResponse) return auth.errorResponse
    const { caller } = auth
    const callerRole = caller.role

    const { userId } = await request.json()
    if (!userId) {
      return NextResponse.json({ error: 'Thiếu userId' }, { status: 400 })
    }

    if (caller.id === userId) {
      return NextResponse.json({ error: 'Không thể xóa chính mình' }, { status: 400 })
    }

    // Xác định role của user bị xóa
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    if (targetProfile?.role === 'super_admin') {
      return NextResponse.json(
        { error: 'Không thể xóa tài khoản Super Admin' },
        { status: 403 },
      )
    }
    if (targetProfile?.role === 'admin' && callerRole !== 'super_admin') {
      return NextResponse.json(
        { error: 'Chỉ Super Admin mới được xóa tài khoản Admin' },
        { status: 403 },
      )
    }

    // Xóa profile trước (tránh ràng buộc FK nếu có), sau đó xóa auth user
    await supabaseAdmin.from('profiles').delete().eq('id', userId)

    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)
    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Delete user error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}
