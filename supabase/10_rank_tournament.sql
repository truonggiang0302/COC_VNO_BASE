-- ============================================================
-- RANK TOURNAMENT (Giải Rank - so đọ số cúp rank theo bảng)
-- Chạy file này 1 lần trong Supabase SQL Editor.
-- ============================================================

-- 1. Bảng đấu (do Admin tạo, ví dụ: Bảng 1: Rank 31 -> 33, Bảng 2: Rank 34 -> 35)
CREATE TABLE IF NOT EXISTS public.rank_groups (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            TEXT NOT NULL,
    min_rank        INT NOT NULL CHECK (min_rank >= 0),
    max_rank        INT NOT NULL CHECK (max_rank >= min_rank),
    is_closed       BOOLEAN NOT NULL DEFAULT FALSE,
    winner_entry_id BIGINT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Danh sách acc đăng ký vào từng bảng
--    1 user có thể đăng ký nhiều acc (thậm chí ở nhiều bảng khác nhau).
--    Mỗi player_tag chỉ được đăng ký 1 lần duy nhất trong toàn giải.
CREATE TABLE IF NOT EXISTS public.rank_entries (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    group_id    BIGINT NOT NULL REFERENCES public.rank_groups(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    player_tag  TEXT NOT NULL UNIQUE,
    player_name TEXT NOT NULL,
    rank_level  INT,
    rank_name   TEXT,
    rank_icon   TEXT,
    trophies    INT NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rank_entries_group_id ON public.rank_entries (group_id);
CREATE INDEX IF NOT EXISTS idx_rank_entries_user_id ON public.rank_entries (user_id);

-- RLS: đọc qua authenticated, ghi chỉ qua API service_role
ALTER TABLE public.rank_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rank_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read rank_groups" ON public.rank_groups;
CREATE POLICY "Authenticated can read rank_groups"
    ON public.rank_groups FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can read rank_entries" ON public.rank_entries;
CREATE POLICY "Authenticated can read rank_entries"
    ON public.rank_entries FOR SELECT TO authenticated USING (true);
