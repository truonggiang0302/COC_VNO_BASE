import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/utils/supabase/admin'
import {
  fetchCurrentWar,
  fetchCwlGroup,
  fetchCwlWar,
  getCocConfig,
  normalizeCocTag,
  type CocWar,
} from '@/lib/coc'

export const dynamic = 'force-dynamic'

interface PendingNotification {
  attackKey: string
  warType: 'cwl' | 'classic'
  warTag: string
  order: number
  text: string
  isHeader?: boolean
  onlyWithNewAttacks?: boolean
}

function formatCocDateVN(raw?: string): string | null {
  if (!raw) return null
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/)
  if (!m) return null
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z`
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
  }).formatToParts(date)
  const day = parts.find((p) => p.type === 'day')?.value
  const month = parts.find((p) => p.type === 'month')?.value
  return day && month ? `${day}/${month}` : null
}

function formatWarHeaderMessage(
  warType: 'cwl' | 'classic',
  enemyName: string,
  options?: { roundNumber?: number; startTime?: string },
): string {
  if (warType === 'cwl') {
    const roundLabel = options?.roundNumber ? `Ngày ${options.roundNumber} ` : ''
    return `━━━ 🏆 CWL • ${roundLabel}vs ${enemyName} đang bắt đầu ━━━`
  }
  const dateStr = formatCocDateVN(options?.startTime)
  return dateStr
    ? `━━━ ⚔️ WAR • vs ${enemyName} (${dateStr}) đang bắt đầu ━━━`
    : `━━━ ⚔️ WAR • vs ${enemyName} đang bắt đầu ━━━`
}

function formatStarsIcon(stars: number): string {
  if (stars === 3) return '⭐⭐⭐'
  if (stars === 2) return '⭐⭐'
  if (stars === 1) return '⭐'
  return '0⭐'
}

const MY_SIDE_QUIPS = {
  threeStar: [
    'Đẳng cấp! 🔥',
    'Dọn sạch không tì vết! 💪',
    'Quá mượt, 10 điểm không có nhưng! 😎',
    'Nhà địch bay màu trong nốt nhạc! 💥',
  ],
  twoStarHigh: [
    'Tiếc đứt ruột, thiếu đúng 1 hơi! 😭',
    '9x% 2 sao — đặc sản làng mình! 🤣',
    'Hết giờ đúng lúc thế tráng sĩ? 😂',
  ],
  twoStarLow: [
    'Lại 2 sao rồi, về uống nước đi tráng sĩ! 😂',
    'Nhường anh em dọn hộ à? 😏',
    'Suýt thì 3 sao... mà thôi! 🤣',
  ],
  oneStar: [
    'Nho củ hôm nay ngon quá ha 🤣',
    'Làm quả hòn dái to tướng 🤣',
    'Ôi ! Lại quả nho chỉm rồi 🤣',
  ],
  zeroStar: [
    'Đi dạo ngắm cảnh nhà địch à tráng sĩ? 💀',
  ],
}

function pickRandom(items: string[]): string {
  return items[Math.floor(Math.random() * items.length)]
}

function getMySideQuip(stars: number, pct: number): string {
  if (stars === 3) return pickRandom(MY_SIDE_QUIPS.threeStar)
  if (stars === 2) return pickRandom(pct >= 90 ? MY_SIDE_QUIPS.twoStarHigh : MY_SIDE_QUIPS.twoStarLow)
  if (stars === 1) return pickRandom(MY_SIDE_QUIPS.oneStar)
  return pickRandom(MY_SIDE_QUIPS.zeroStar)
}

function formatAttackMessage(
  isMySide: boolean,
  attackerName: string,
  defenderName: string,
  stars: number,
  destructionPct: number,
): string {
  const pct = Math.round(destructionPct)
  const sideIcon = isMySide ? '🟢' : '🔴'
  const base = `${sideIcon} ${attackerName} vừa tấn công nhà ${defenderName} được ${formatStarsIcon(stars)} (${pct}%)`
  return isMySide ? `${base} — ${getMySideQuip(stars, pct)}` : base
}

function collectWarNotifications(
  war: CocWar,
  warType: 'cwl' | 'classic',
  warTag: string,
  myClanTag: string,
  roundNumber?: number,
): PendingNotification[] {
  if (war.state !== 'inWar' && war.state !== 'warEnded') return []

  const isClanSideMine = normalizeCocTag(war.clan.tag) === myClanTag
  const mySide = isClanSideMine ? war.clan : war.opponent
  const enemySide = isClanSideMine ? war.opponent : war.clan

  const nameByTag = new Map<string, string>()
  ;(mySide.members ?? []).forEach((m) => nameByTag.set(normalizeCocTag(m.tag), m.name))
  ;(enemySide.members ?? []).forEach((m) => nameByTag.set(normalizeCocTag(m.tag), m.name))

  const out: PendingNotification[] = []

  // Tin nhắn ngăn cách mở trận (chỉ bắn 1 lần mỗi trận)
  const enemyName = enemySide.name?.trim() || enemySide.tag
  out.push({
    attackKey: `${warType}:${warTag}:header`,
    warType,
    warTag,
    order: -1,
    text: formatWarHeaderMessage(warType, enemyName, {
      roundNumber,
      startTime: war.startTime,
    }),
    isHeader: true,
    onlyWithNewAttacks: war.state === 'warEnded',
  })

  // Phe ta
  for (const member of mySide.members ?? []) {
    for (const atk of member.attacks ?? []) {
      // War thường: phe ta bắn mọi trận tạch (0★, 1★, 2★). CWL: phe ta bắn tất cả (0/1/2/3★).
      if (warType === 'classic' && atk.stars === 3) continue

      const attackerTag = normalizeCocTag(atk.attackerTag)
      const defenderTag = normalizeCocTag(atk.defenderTag)
      const attackerName = nameByTag.get(attackerTag) ?? member.name
      const defenderName = nameByTag.get(defenderTag) ?? defenderTag

      out.push({
        attackKey: `${warType}:${warTag}:${attackerTag}:${defenderTag}:${atk.order}`,
        warType,
        warTag,
        order: atk.order,
        text: formatAttackMessage(true, attackerName, defenderName, atk.stars, atk.destructionPercentage),
      })
    }
  }

  // Phe địch: chỉ áp dụng cho CWL và chỉ bắn khi 1★ hoặc 2★
  if (warType === 'cwl') {
    for (const member of enemySide.members ?? []) {
      for (const atk of member.attacks ?? []) {
        if (atk.stars !== 1 && atk.stars !== 2) continue

        const attackerTag = normalizeCocTag(atk.attackerTag)
        const defenderTag = normalizeCocTag(atk.defenderTag)
        const attackerName = nameByTag.get(attackerTag) ?? member.name
        const defenderName = nameByTag.get(defenderTag) ?? defenderTag

        out.push({
          attackKey: `${warType}:${warTag}:${attackerTag}:${defenderTag}:${atk.order}`,
          warType,
          warTag,
          order: atk.order,
          text: formatAttackMessage(false, attackerName, defenderName, atk.stars, atk.destructionPercentage),
        })
      }
    }
  }

  return out.sort((a, b) => a.order - b.order)
}

async function sendTelegramMessage(botToken: string, chatId: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function GET(request: Request) {
  const secret = process.env.NOTIFY_CRON_SECRET
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình NOTIFY_CRON_SECRET trên server' },
      { status: 500 },
    )
  }

  const { searchParams } = new URL(request.url)
  const querySecret = searchParams.get('secret')
  const authHeader = request.headers.get('authorization') || ''
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''

  if (querySecret !== secret && bearer !== secret) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!botToken || !chatId) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID' },
      { status: 500 },
    )
  }

  const { clanTag } = getCocConfig()
  const candidates: PendingNotification[] = []
  const errors: string[] = []

  // 1) Quét War thường (chỉ phe ta, chỉ 1★ và 2★)
  const classicRes = await fetchCurrentWar()
  if (classicRes.war && classicRes.war.state === 'inWar') {
    const classicId = classicRes.war.preparationStartTime || classicRes.war.startTime || 'classic'
    candidates.push(...collectWarNotifications(classicRes.war, 'classic', classicId, clanTag))
  } else if (classicRes.error) {
    errors.push(`classic: ${classicRes.error}`)
  }

  // 2) Quét CWL (phe ta: tất cả | phe địch: 1★ và 2★)
  const cwlGroupRes = await fetchCwlGroup()
  if (cwlGroupRes.group) {
    const warEntries = cwlGroupRes.group.rounds.flatMap((r, idx) =>
      r.warTags
        .filter((t) => t && t !== '#0')
        .map((tag) => ({ tag, roundNumber: idx + 1 })),
    )

    // Chỉ lấy các trận đang đánh có Clan mình tham gia
    const warResults = await Promise.all(
      warEntries.map(({ tag, roundNumber }) =>
        fetchCwlWar(tag).then((r) => ({ tag, roundNumber, ...r })),
      ),
    )
    for (const item of warResults) {
      if (!item.war) continue
      const involvesUs =
        normalizeCocTag(item.war.clan.tag) === clanTag ||
        normalizeCocTag(item.war.opponent.tag) === clanTag
      if (!involvesUs) continue
      if (item.war.state !== 'inWar' && item.war.state !== 'warEnded') continue
      candidates.push(...collectWarNotifications(item.war, 'cwl', item.tag, clanTag, item.roundNumber))
    }
  } else if (cwlGroupRes.error) {
    errors.push(`cwl: ${cwlGroupRes.error}`)
  }

  if (candidates.length === 0) {
    return NextResponse.json({ ok: true, checked: 0, sent: 0, errors })
  }

  // 3) Lọc bỏ các lượt đánh đã bắn trước đó
  const keys = candidates.map((c) => c.attackKey)
  const { data: alreadySent } = await supabaseAdmin
    .from('war_notified_attacks')
    .select('attack_key')
    .in('attack_key', keys)

  const sentSet = new Set((alreadySent ?? []).map((r) => r.attack_key as string))
  const warsWithNewAttacks = new Set(
    candidates
      .filter((c) => !c.isHeader && !sentSet.has(c.attackKey))
      .map((c) => `${c.warType}:${c.warTag}`),
  )
  const toSend = candidates.filter((c) => {
    if (sentSet.has(c.attackKey)) return false
    if (c.isHeader && c.onlyWithNewAttacks) {
      return warsWithNewAttacks.has(`${c.warType}:${c.warTag}`)
    }
    return true
  })

  let sentCount = 0
  for (const item of toSend) {
    const ok = await sendTelegramMessage(botToken, chatId, item.text)
    if (ok) {
      await supabaseAdmin.from('war_notified_attacks').upsert(
        {
          attack_key: item.attackKey,
          war_type: item.warType,
          war_tag: item.warTag,
        },
        { onConflict: 'attack_key' },
      )
      sentCount++
    }
  }

  return NextResponse.json({
    ok: true,
    checked: candidates.length,
    newFound: toSend.length,
    sent: sentCount,
    errors,
  })
}
