import type { Metadata } from 'next'
import Header from '@/components/Header'
import TeamBattleClient from './TeamBattleClient'

export const metadata: Metadata = {
  title: 'Đấu tổ đội | VietNamOnline - COC Esports Clan',
  description: 'Nhập điểm giải đấu tổ đội theo thể thức 2v2 đến 10v10',
}

export default function TeamBattlePage() {
  return (
    <div className="min-h-screen bg-[#141210] text-stone-200">
      <Header />
      <TeamBattleClient />
    </div>
  )
}
