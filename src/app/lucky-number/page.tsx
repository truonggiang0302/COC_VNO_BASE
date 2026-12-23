import type { Metadata } from 'next'
import { createClient } from '@/utils/supabase/server'
import { supabaseAdmin } from '@/utils/supabase/admin'
import { fetchCwlGroup, getCocConfig } from '@/lib/coc'
import Header from '@/components/Header'
import CwlTabsClient from './CwlTabsClient'

export const metadata: Metadata = {
  title: 'Giải đấu CWL | VietNamOnline - COC Esports Clan',
  description: 'Thông tin bảng đấu CWL và mini-game chọn số may mắn CWL',
}

export default async function LuckyNumberPage() {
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

  const cwlResult = await fetchCwlGroup()
  const { clanTag } = getCocConfig()

  return (
    <div className="min-h-screen bg-[#12100e] text-stone-200">
      <Header />
      <CwlTabsClient
        initialGroup={cwlResult.group}
        initialNotFound={cwlResult.notFound}
        initialUpdatedAt={cwlResult.updatedAt}
        initialStale={cwlResult.stale}
        initialError={cwlResult.error}
        canEdit={canEdit}
        myClanTag={clanTag}
      />
    </div>
  )
}
