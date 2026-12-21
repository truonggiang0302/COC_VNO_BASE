import { NextResponse } from 'next/server'
import { requireAdmin, supabaseAdmin } from '@/utils/supabase/admin'

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin()
    if (auth.errorResponse) return auth.errorResponse
    const { caller } = auth
    const callerRole = caller.role

    const { userId, role, name, tag, password } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: 'Thiếu userId' }, { status: 400 })
    }

    // Xác định role của user bị tác động (để giới hạn quyền)
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    if (targetProfile?.role === 'super_admin' && callerRole !== 'super_admin') {
      return NextResponse.json({ error: 'Không có quyền sửa tài khoản Super Admin' }, { status: 403 })
    }
    // Admin thường không được sửa/đổi mật khẩu của admin khác
    if (targetProfile?.role === 'admin' && callerRole !== 'super_admin' && userId !== caller.id) {
      return NextResponse.json(
        { error: 'Chỉ Super Admin mới được chỉnh sửa tài khoản Admin khác' },
        { status: 403 },
      )
    }

    const updateData: Record<string, string> = {}

    if (role !== undefined) {
      if (!['viewer', 'admin', 'super_admin'].includes(role)) {
        return NextResponse.json({ error: 'Role không hợp lệ' }, { status: 400 })
      }
      if (callerRole !== 'super_admin') {
        return NextResponse.json(
          { error: 'Chỉ Super Admin mới được thay đổi vai trò' },
          { status: 403 },
        )
      }
      if (userId === caller.id) {
        return NextResponse.json(
          { error: 'Không thể tự thay đổi vai trò của chính mình' },
          { status: 400 },
        )
      }
      updateData.role = role
    }

    if (name !== undefined) {
      updateData.name = name.trim()
    }

    if (tag !== undefined) {
      const normalized = tag.trim().replace(/\s/g, '')
      if (normalized && !normalized.startsWith('#')) {
        updateData.tag = '#' + normalized.toUpperCase()
      } else {
        updateData.tag = normalized.toUpperCase()
      }
    }

    if (Object.keys(updateData).length === 0 && !password) {
      return NextResponse.json({ error: 'Không có dữ liệu để cập nhật' }, { status: 400 })
    }

    if (Object.keys(updateData).length > 0) {
      const { error } = await supabaseAdmin
        .from('profiles')
        .update(updateData)
        .eq('id', userId)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
    }

    // Đặt lại mật khẩu (nếu có)
    if (password !== undefined && password !== null && password !== '') {
      if (typeof password !== 'string' || password.length < 6) {
        return NextResponse.json(
          { error: 'Mật khẩu phải có ít nhất 6 ký tự' },
          { status: 400 },
        )
      }
      const { error: pwError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password,
      })
      if (pwError) {
        return NextResponse.json({ error: pwError.message }, { status: 400 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Update profile error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}