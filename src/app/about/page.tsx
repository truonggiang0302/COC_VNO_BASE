import type { Metadata } from 'next'
import { createClient } from '@/utils/supabase/server'
import { supabaseAdmin } from '@/utils/supabase/admin'
import { fetchClanData, getCocAccountOwners } from '@/lib/coc'
import Header from '@/components/Header'
import AboutClient from './AboutClient'

export const metadata: Metadata = {
  title: 'Giới thiệu | VietNamOnline - COC Esports Clan',
  description: 'Thông tin tổng quan Clan và bảng danh sách thành viên Clash of Clans',
}

export default async function AboutPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let canEdit = false
  if (user) {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()
    canEdit = profile?.role === 'admin' || profile?.role === 'super_admin'
  }

  const [clanResult, owners] = await Promise.all([
    fetchClanData(),
    getCocAccountOwners(),
  ])

  return (
    <div className="min-h-screen bg-[#141210] text-stone-200">
      <Header />
      <AboutClient
        initialClan={clanResult.clan}
        initialUpdatedAt={clanResult.updatedAt}
        initialStale={clanResult.stale}
        initialError={clanResult.error}
        initialOwners={owners}
        canEdit={canEdit}
      />
    </div>
  )
}
