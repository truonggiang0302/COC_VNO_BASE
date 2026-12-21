import { NextResponse } from 'next/server'
import { getCaller, supabaseAdmin } from '@/utils/supabase/admin'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get('email')
    if (!email) {
      return NextResponse.json({ error: 'Thiếu email' }, { status: 400 })
    }

    const caller = await getCaller()
    if (!caller) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
    }

    const isPrivileged = caller.role === 'admin' || caller.role === 'super_admin'
    if (!isPrivileged && caller.email?.toLowerCase() !== email.toLowerCase()) {
      return NextResponse.json({ error: 'Không có quyền xem hồ sơ người khác' }, { status: 403 })
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, tag, role, name')
      .eq('email', email)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 })
    }

    return NextResponse.json({
      id: profile.id,
      tag: profile.tag,
      role: profile.role,
      name: profile.name,
    })
  } catch (err) {
    console.error('Get profile by email error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}
