import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/utils/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { error } = await supabaseAdmin
      .from('clan_members')
      .select('id')
      .limit(1)

    if (error) {
      return NextResponse.json(
        { ok: false, db: 'down' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return NextResponse.json(
      { ok: true, db: 'up', timestamp: new Date().toISOString() },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return NextResponse.json(
      { ok: false, db: 'down' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
