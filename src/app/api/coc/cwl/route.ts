import { NextResponse } from 'next/server'
import { getCaller } from '@/utils/supabase/admin'
import { fetchCwlGroup } from '@/lib/coc'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const caller = await getCaller()
  if (!caller) {
    return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  }

  const canEdit = caller.role === 'admin' || caller.role === 'super_admin'
  const { searchParams } = new URL(request.url)
  const forceRefresh = searchParams.get('refresh') === '1' && canEdit

  const result = await fetchCwlGroup({ forceRefresh })
  return NextResponse.json({
    ...result,
    canEdit,
  })
}
