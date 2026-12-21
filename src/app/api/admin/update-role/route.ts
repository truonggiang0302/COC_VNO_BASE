import { NextResponse } from 'next/server'
import { requireAdmin, supabaseAdmin } from '@/utils/supabase/admin'

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin()
    if (auth.errorResponse) return auth.errorResponse
    const { caller } = auth

    if (caller.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Chỉ Super Admin mới có quyền thay đổi vai trò' },
        { status: 403 },
      )
    }

    const { userId, role } = await request.json()

    if (!userId || !role) {
      return NextResponse.json({ error: 'Thiếu userId hoặc role' }, { status: 400 })
    }

    if (!['viewer', 'admin', 'super_admin'].includes(role)) {
      return NextResponse.json({ error: 'Role không hợp lệ' }, { status: 400 })
    }

    if (userId === caller.id) {
      return NextResponse.json({ error: 'Không thể tự thay đổi vai trò của chính mình' }, { status: 400 })
    }

    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    if (targetProfile?.role === 'super_admin') {
      return NextResponse.json({ error: 'Không thể thay đổi vai trò Super Admin' }, { status: 403 })
    }

    const { error } = await supabaseAdmin
      .from('profiles')
      .update({ role })
      .eq('id', userId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Update role error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}