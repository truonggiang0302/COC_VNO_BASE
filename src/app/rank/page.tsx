import type { Metadata } from 'next'
import Header from '@/components/Header'
import RankClient from './RankClient'

export const metadata: Metadata = {
  title: 'Giải Rank | VietNamOnline - COC Esports Clan',
  description: 'Đăng ký và so đọ số cúp Rank theo từng bảng đấu',
}

export default function RankPage() {
  return (
    <div className="min-h-screen bg-[#141210] text-stone-200">
      <Header />
      <RankClient />
    </div>
  )
}
