import { createClient } from '@/utils/supabase/server'
import { supabaseAdmin } from '@/utils/supabase/admin'
import type { UserRole } from '@/types'
import HeaderClient, { type HeaderUser } from './HeaderClient'

export default async function Header() {
  let headerUser: HeaderUser | null = null

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role, name')
        .eq('id', user.id)
        .single()

      headerUser = {
        email: user.email ?? '',
        displayName: profile?.name?.trim() || user.email || 'Thành viên',
        role: ((profile?.role as string | undefined) ?? 'viewer') as UserRole,
      }
    }
  } catch {
    headerUser = null
  }

  return <HeaderClient user={headerUser} />
}
