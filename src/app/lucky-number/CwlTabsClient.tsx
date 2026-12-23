'use client'

import { useState } from 'react'
import { Crown, Dices } from 'lucide-react'
import type { CocCwlGroup } from '@/lib/coc'
import { cn } from '@/lib/cn'
import CwlGroupPanel from './CwlGroupPanel'
import LuckyNumberClient from './LuckyNumberClient'

interface CwlTabsClientProps {
  initialGroup: CocCwlGroup | null
  initialNotFound: boolean
  initialUpdatedAt: string | null
  initialStale: boolean
  initialError: string | null
  canEdit: boolean
  myClanTag: string
}

export default function CwlTabsClient(props: CwlTabsClientProps) {
  const [tab, setTab] = useState<'group' | 'lucky'>('group')

  return (
    <div className="pt-6">
      {/* 2 tab trong menu Giải đấu CWL */}
      <div className="mx-auto mb-6 max-w-7xl px-4">
        <div className="inline-flex w-full gap-1.5 rounded-2xl border border-stone-750 bg-[#171410] p-1.5 sm:w-auto">
          <button
            type="button"
            onClick={() => setTab('group')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all sm:flex-initial',
              tab === 'group'
                ? 'btn-gold shadow-md'
                : 'text-stone-400 hover:bg-stone-800/70 hover:text-stone-100',
            )}
          >
            <Crown className="h-4 w-4" />
            Bảng đấu CWL
          </button>
          <button
            type="button"
            onClick={() => setTab('lucky')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all sm:flex-initial',
              tab === 'lucky'
                ? 'btn-gold shadow-md'
                : 'text-stone-400 hover:bg-stone-800/70 hover:text-stone-100',
            )}
          >
            <Dices className="h-4 w-4" />
            Số may mắn CWL
          </button>
        </div>
      </div>

      {tab === 'group' ? <CwlGroupPanel {...props} /> : <LuckyNumberClient />}
    </div>
  )
}
