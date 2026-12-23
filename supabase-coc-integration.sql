-- ============================================================
-- CLASH OF CLANS INTEGRATION: Multi-tag per user + API Cache
-- Chạy file này 1 lần trong Supabase SQL Editor.
-- ============================================================

-- 1. Bảng liên kết 1 user <-> nhiều player_tag Clash of Clans
--    Mỗi player_tag chỉ được gắn cho 1 user duy nhất (UNIQUE).
CREATE TABLE IF NOT EXISTS public.user_coc_accounts (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    player_tag TEXT NOT NULL UNIQUE,
    note       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_coc_accounts_user_id
    ON public.user_coc_accounts (user_id);

ALTER TABLE public.user_coc_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read user_coc_accounts" ON public.user_coc_accounts;
CREATE POLICY "Authenticated can read user_coc_accounts"
    ON public.user_coc_accounts FOR SELECT TO authenticated USING (true);

-- Chuyển dữ liệu cũ từ cột profiles.tag (nếu có) sang bảng mới user_coc_accounts
-- (Giữ nguyên cột profiles.tag cũ để không ảnh hưởng dữ liệu lịch sử.)
INSERT INTO public.user_coc_accounts (user_id, player_tag)
SELECT
    id,
    CASE
        WHEN LEFT(UPPER(REGEXP_REPLACE(TRIM(tag), '\s+', '', 'g')), 1) = '#'
            THEN UPPER(REGEXP_REPLACE(TRIM(tag), '\s+', '', 'g'))
        ELSE '#' || UPPER(REGEXP_REPLACE(TRIM(tag), '\s+', '', 'g'))
    END AS normalized_tag
FROM public.profiles
WHERE tag IS NOT NULL
  AND TRIM(tag) <> ''
ON CONFLICT (player_tag) DO NOTHING;

-- 2. Bảng cache dữ liệu từ Clash of Clans API (tránh lỗi khi API bảo trì & load nhanh)
CREATE TABLE IF NOT EXISTS public.coc_cache (
    key        TEXT PRIMARY KEY,
    payload    JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.coc_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read coc_cache" ON public.coc_cache;
CREATE POLICY "Authenticated can read coc_cache"
    ON public.coc_cache FOR SELECT TO authenticated USING (true);
