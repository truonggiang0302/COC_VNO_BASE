-- ============================================================
-- TEAM BATTLE REGISTRATIONS (Đăng ký tham gia Đấu tổ đội)
-- Không phân chia bảng lúc đăng ký — Admin tự xếp vào Đội 1 / Đội 2 sau.
-- Chạy file này 1 lần trong Supabase SQL Editor.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.team_battle_registrations (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    player_tag  TEXT NOT NULL UNIQUE,
    player_name TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tb_registrations_user_id
    ON public.team_battle_registrations (user_id);

ALTER TABLE public.team_battle_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read team_battle_registrations" ON public.team_battle_registrations;
CREATE POLICY "Authenticated can read team_battle_registrations"
    ON public.team_battle_registrations FOR SELECT TO authenticated USING (true);
