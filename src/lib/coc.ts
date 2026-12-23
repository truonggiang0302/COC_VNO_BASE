import { supabaseAdmin } from '@/utils/supabase/admin'

const DEFAULT_BASE_URL = 'https://cocproxy.royaleapi.dev'
const DEFAULT_CLAN_TAG = '#PLUCPCYG'

const CLAN_CACHE_TTL_MS = 10 * 60 * 1000 // 10 phút
const CWL_CACHE_TTL_MS = 5 * 60 * 1000   // 5 phút

export function getCocConfig() {
  const baseUrl = (process.env.COC_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
  const token = process.env.COC_API_TOKEN || ''
  const clanTag = normalizeCocTag(process.env.COC_CLAN_TAG || DEFAULT_CLAN_TAG)
  return { baseUrl, token, clanTag }
}

export function normalizeCocTag(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '').toUpperCase()
  if (!cleaned) return ''
  return cleaned.startsWith('#') ? cleaned : `#${cleaned}`
}

export function encodeCocTag(tag: string): string {
  return encodeURIComponent(normalizeCocTag(tag))
}

/**
 * Tự động suy ra mức rank dạng số từ leagueTier (hoặc league cũ).
 * CoC API v1 dùng id 9 chữ số dạng 105000033 cho Electro 33, 105000034+ cho Legend III/II/I.
 */
export function extractRankLevel(member: Pick<CocMember, 'leagueTier' | 'league'>): number | null {
  const tier = member.leagueTier
  if (tier) {
    if (typeof tier.id === 'number' && tier.id >= 105000000 && tier.id < 106000000) {
      return tier.id - 105000000
    }
    if (typeof tier.id === 'number' && tier.id >= 10500000 && tier.id < 10600000) {
      return tier.id - 10500000
    }
    if (tier.name) {
      const normalized = tier.name.trim().toLowerCase()
      if (/^legend\s*(iii|3)$/.test(normalized)) return 34
      if (/^legend\s*(ii|2)$/.test(normalized)) return 35
      if (/^legend\s*(i|1)$/.test(normalized)) return 36
      if (/^legend(\s+league)?$/.test(normalized)) return 34
      const m = tier.name.match(/(\d+)\s*$/)
      if (m) return Number(m[1])
    }
  }
  if (member.league?.name) {
    const normalized = member.league.name.trim().toLowerCase()
    if (/^legend\s*(iii|3)$/.test(normalized)) return 34
    if (/^legend\s*(ii|2)$/.test(normalized)) return 35
    if (/^legend\s*(i|1)$/.test(normalized)) return 36
    if (/^legend(\s+league)?$/.test(normalized)) return 34
    const m = member.league.name.match(/(\d+)\s*$/)
    if (m) return Number(m[1])
  }
  return null
}

export function getMemberLeagueDisplay(member: Pick<CocMember, 'leagueTier' | 'league'>): {
  name: string
  icon: string | null
  level: number | null
} {
  const displayLeague = member.leagueTier ?? member.league
  const icon =
    member.leagueTier?.iconUrls?.small ??
    member.leagueTier?.iconUrls?.large ??
    member.league?.iconUrls?.small ??
    member.league?.iconUrls?.medium ??
    null
  return {
    name: displayLeague?.name || 'Unranked',
    icon,
    level: extractRankLevel(member),
  }
}

export interface CocBadgeUrls {
  small?: string
  medium?: string
  large?: string
}

export interface CocLeague {
  id: number
  name: string
  iconUrls?: {
    tiny?: string
    small?: string
    medium?: string
    large?: string
  }
}

export interface CocMember {
  tag: string
  name: string
  role: 'leader' | 'coLeader' | 'admin' | 'member'
  townHallLevel: number
  expLevel: number
  league?: CocLeague
  leagueTier?: CocLeague
  trophies: number
  builderBaseTrophies?: number
  clanRank: number
  previousClanRank?: number
  donations: number
  donationsReceived: number
}

export interface CocClan {
  tag: string
  name: string
  type?: string
  description?: string
  location?: { id: number; name: string; countryCode?: string }
  badgeUrls?: CocBadgeUrls
  clanLevel: number
  clanPoints: number
  clanBuilderBasePoints?: number
  clanCapitalPoints?: number
  capitalLeague?: { id: number; name: string }
  warLeague?: { id: number; name: string }
  warFrequency?: string
  warWinStreak?: number
  warWins?: number
  warTies?: number
  warLosses?: number
  isWarLogPublic?: boolean
  members: number
  memberList?: CocMember[]
  labels?: Array<{ id: number; name: string; iconUrls?: { small?: string; medium?: string } }>
}

export interface CocCwlClan {
  tag: string
  name: string
  clanLevel: number
  badgeUrls?: CocBadgeUrls
  members?: Array<{ tag: string; name: string; townHallLevel: number }>
}

export interface CocCwlGroup {
  state: string
  season: string
  clans: CocCwlClan[]
  rounds: Array<{ warTags: string[] }>
}

interface CacheRow<T> {
  payload: T
  updated_at: string
}

async function readCache<T>(key: string): Promise<CacheRow<T> | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from('coc_cache')
      .select('payload, updated_at')
      .eq('key', key)
      .maybeSingle()
    if (error || !data) return null
    return data as CacheRow<T>
  } catch {
    return null
  }
}

async function writeCache(key: string, payload: unknown): Promise<void> {
  try {
    await supabaseAdmin
      .from('coc_cache')
      .upsert(
        { key, payload, updated_at: new Date().toISOString() },
        { onConflict: 'key' },
      )
  } catch {
    // Bỏ qua lỗi cache nếu bảng chưa được tạo
  }
}

async function fetchCocEndpoint<T>(path: string): Promise<{ status: number; data: T | null; error?: string }> {
  const { baseUrl, token } = getCocConfig()
  if (!token) {
    return { status: 0, data: null, error: 'Chưa cấu hình biến môi trường COC_API_TOKEN trên server' }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!res.ok) {
      let msg = `COC API lỗi HTTP ${res.status}`
      try {
        const body = (await res.json()) as { message?: string; reason?: string }
        if (body.message) msg = body.message
        else if (body.reason) msg = body.reason
      } catch {
        // ignore JSON parse errors
      }
      return { status: res.status, data: null, error: msg }
    }

    const data = (await res.json()) as T
    return { status: res.status, data }
  } catch (err) {
    const msg = err instanceof Error && err.name === 'AbortError'
      ? 'Hết thời gian chờ phản hồi từ COC API'
      : 'Không kết nối được COC API'
    return { status: 0, data: null, error: msg }
  } finally {
    clearTimeout(timeout)
  }
}

export async function fetchClanData(options?: { forceRefresh?: boolean }): Promise<{
  clan: CocClan | null
  updatedAt: string | null
  stale: boolean
  error: string | null
}> {
  const { clanTag } = getCocConfig()
  const cacheKey = `clan:${clanTag}`
  const cached = await readCache<CocClan>(cacheKey)

  if (cached && !options?.forceRefresh) {
    const age = Date.now() - new Date(cached.updated_at).getTime()
    if (age < CLAN_CACHE_TTL_MS) {
      return { clan: cached.payload, updatedAt: cached.updated_at, stale: false, error: null }
    }
  }

  const fresh = await fetchCocEndpoint<CocClan>(`/v1/clans/${encodeCocTag(clanTag)}`)
  if (fresh.data) {
    await writeCache(cacheKey, fresh.data)
    return { clan: fresh.data, updatedAt: new Date().toISOString(), stale: false, error: null }
  }

  if (cached) {
    return {
      clan: cached.payload,
      updatedAt: cached.updated_at,
      stale: true,
      error: fresh.error ?? 'Đang dùng dữ liệu cache cũ',
    }
  }

  return {
    clan: null,
    updatedAt: null,
    stale: false,
    error: fresh.error ?? 'Không tải được thông tin Clan',
  }
}

export async function fetchCwlGroup(options?: { forceRefresh?: boolean }): Promise<{
  group: CocCwlGroup | null
  notFound: boolean
  updatedAt: string | null
  stale: boolean
  error: string | null
}> {
  const { clanTag } = getCocConfig()
  const cacheKey = `cwl:${clanTag}`
  const cached = await readCache<CocCwlGroup | { notFound: true }>(cacheKey)

  if (cached && !options?.forceRefresh) {
    const age = Date.now() - new Date(cached.updated_at).getTime()
    if (age < CWL_CACHE_TTL_MS) {
      if ('notFound' in cached.payload) {
        return { group: null, notFound: true, updatedAt: cached.updated_at, stale: false, error: null }
      }
      return { group: cached.payload, notFound: false, updatedAt: cached.updated_at, stale: false, error: null }
    }
  }

  const fresh = await fetchCocEndpoint<CocCwlGroup>(
    `/v1/clans/${encodeCocTag(clanTag)}/currentwar/leaguegroup`,
  )

  if (fresh.data) {
    await writeCache(cacheKey, fresh.data)
    return {
      group: fresh.data,
      notFound: false,
      updatedAt: new Date().toISOString(),
      stale: false,
      error: null,
    }
  }

  if (fresh.status === 404) {
    await writeCache(cacheKey, { notFound: true })
    return {
      group: null,
      notFound: true,
      updatedAt: new Date().toISOString(),
      stale: false,
      error: null,
    }
  }

  if (cached) {
    if ('notFound' in cached.payload) {
      return { group: null, notFound: true, updatedAt: cached.updated_at, stale: true, error: fresh.error ?? null }
    }
    return {
      group: cached.payload,
      notFound: false,
      updatedAt: cached.updated_at,
      stale: true,
      error: fresh.error ?? null,
    }
  }

  return {
    group: null,
    notFound: false,
    updatedAt: null,
    stale: false,
    error: fresh.error ?? 'Không tải được dữ liệu CWL',
  }
}

export interface CocWarAttack {
  attackerTag: string
  defenderTag: string
  stars: number
  destructionPercentage: number
  order: number
  duration?: number
}

export interface CocWarMember {
  tag: string
  name: string
  townhallLevel: number
  mapPosition: number
  attacks?: CocWarAttack[]
}

export interface CocWarClanSide {
  tag: string
  name: string
  members?: CocWarMember[]
}

export interface CocWar {
  state: 'notInWar' | 'preparation' | 'inWar' | 'warEnded' | string
  preparationStartTime?: string
  startTime?: string
  endTime?: string
  clan: CocWarClanSide
  opponent: CocWarClanSide
}

export async function fetchCurrentWar(): Promise<{
  war: CocWar | null
  error: string | null
}> {
  const { clanTag } = getCocConfig()
  const fresh = await fetchCocEndpoint<CocWar>(`/v1/clans/${encodeCocTag(clanTag)}/currentwar`)
  if (fresh.data) return { war: fresh.data, error: null }
  return { war: null, error: fresh.error ?? null }
}

export async function fetchCwlWar(warTag: string): Promise<{
  war: CocWar | null
  error: string | null
}> {
  const fresh = await fetchCocEndpoint<CocWar>(`/v1/clanwarleagues/wars/${encodeCocTag(warTag)}`)
  if (fresh.data) return { war: fresh.data, error: null }
  return { war: null, error: fresh.error ?? null }
}

export interface CocAccountOwner {
  id: number
  user_id: string
  player_tag: string
  note: string | null
  owner_name: string
}

export async function getCocAccountOwners(): Promise<CocAccountOwner[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from('user_coc_accounts')
      .select('id, user_id, player_tag, note, profiles:user_id ( name, email )')
      .order('created_at', { ascending: true })

    if (error || !data) return []

    return data.map((row) => {
      const p = row.profiles as unknown as { name?: string | null; email?: string | null } | null
      return {
        id: row.id as number,
        user_id: row.user_id as string,
        player_tag: normalizeCocTag(row.player_tag as string),
        note: (row.note as string | null) ?? null,
        owner_name: p?.name?.trim() || p?.email || 'Không rõ',
      }
    })
  } catch {
    return []
  }
}
