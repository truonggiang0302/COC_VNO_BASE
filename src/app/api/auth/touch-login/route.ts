import { NextResponse } from 'next/server'
import { createClient as createServerSupabase } from '@/utils/supabase/server'
import { supabaseAdmin } from '@/utils/supabase/admin'

export const dynamic = 'force-dynamic'

// POST – Ghi nhận lần đăng nhập gần nhất cho chính user đang đăng nhập
export async function POST() {
  try {
    const supabase = await createServerSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
    }

    const now = new Date().toISOString()
    const { error } = await supabaseAdmin
      .from('profiles')
      .update({ last_active_at: now })
      .eq('id', user.id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ ok: true, last_active_at: now })
  } catch (err) {
    console.error('touch-login error:', err)
    return NextResponse.json({ error: 'Lỗi server' }, { status: 500 })
  }
}
