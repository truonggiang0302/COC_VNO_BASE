import { createClient } from '@supabase/supabase-js'
import { createClient as createServerSupabase } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

export type CallerRole = 'viewer' | 'admin' | 'super_admin'

export interface CallerInfo {
  id: string
  email: string | undefined
  role: CallerRole
}

export async function getCaller(): Promise<CallerInfo | null> {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  return {
    id: user.id,
    email: user.email,
    role: ((profile?.role as string | undefined) ?? 'viewer') as CallerRole,
  }
}

export async function requireAdmin(): Promise<
  { caller: CallerInfo; errorResponse?: never } | { caller?: never; errorResponse: NextResponse }
> {
  const caller = await getCaller()
  if (!caller) {
    return { errorResponse: NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 }) }
  }
  if (caller.role !== 'admin' && caller.role !== 'super_admin') {
    return { errorResponse: NextResponse.json({ error: 'Không có quyền' }, { status: 403 }) }
  }
  return { caller }
}

/** Tháng hiện tại theo múi giờ Việt Nam (UTC+7), dạng 'YYYY-MM' */
export function currentMonthVN(): string {
  const vnTime = new Date(Date.now() + 7 * 60 * 60 * 1000)
  return `${vnTime.getUTCFullYear()}-${String(vnTime.getUTCMonth() + 1).padStart(2, '0')}`
}
