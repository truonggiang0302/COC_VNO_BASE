import { NextResponse } from 'next/server'
import { requireAdmin, supabaseAdmin } from '@/utils/supabase/admin'

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin()
    if (auth.errorResponse) return auth.errorResponse
    const callerRole = auth.caller.role

    const { email, password, role, name } = await request.json()

    if (!email || !password) {
      return NextResponse.json({ error: 'Thiếu email hoặc mật khẩu' }, { status: 400 })
    }

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Thiếu tên hiển thị' }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Mật khẩu phải có ít nhất 6 ký tự' }, { status: 400 })
    }

    if (role && !['viewer', 'admin', 'super_admin'].includes(role)) {
      return NextResponse.json({ error: 'Role không hợp lệ' }, { status: 400 })
    }

    // Admin thường chỉ được tạo tài khoản viewer
    if (callerRole !== 'super_admin' && role && role !== 'viewer') {
      return NextResponse.json(
        { error: 'Chỉ Super Admin mới được tạo tài khoản Admin' },
        { status: 403 },
      )
    }

    // Tạo user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 400 })
    }

    // Cập nhật name + role
    if (authData.user) {
      const updateData: Record<string, string> = { name: name.trim() }
      if (role && role !== 'viewer') {
        updateData.role = role
      }
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .update(updateData)
        .eq('id', authData.user.id)

      if (profileError) {
        console.error('Failed to update profile:', profileError)
      }
    }

    return NextResponse.json({
      success: true,
      user: { id: authData.user?.id, email: authData.user?.email, name: name.trim() },
    })
  } catch (err) {
    console.error('Create user error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}