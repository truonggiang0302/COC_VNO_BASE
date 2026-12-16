-- ============================================================
-- TEAM BATTLE (Đấu tổ đội) - Giải nhập điểm theo đội
-- Chỉ tồn tại 1 phiên giải duy nhất (dòng id = 1).
-- Xóa giải = xóa dòng này rồi tạo lại từ đầu.
-- ============================================================

-- 1. Bảng trạng thái giải (cấu hình + hoàn trạng)
--    status: 'setup' = dang cau hinh | 'running' = da bat dau (khoa cung cau hinh) | 'finished' = da ket thuc
CREATE TABLE IF NOT EXISTS public.team_battle_state (
    id         INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    status     TEXT NOT NULL DEFAULT 'setup' CHECK (status IN ('setup', 'running', 'finished')),
    format     INT NOT NULL DEFAULT 5 CHECK (format IN (2, 3, 5, 6, 8, 10)), -- so thanh vien moi doi (2v2, 3v3, 5v5, 6v6, 8v8, 10v10)
    rounds     INT NOT NULL DEFAULT 3 CHECK (rounds BETWEEN 1 AND 5),
    team1_name TEXT NOT NULL DEFAULT 'BẢNG 1',
    team2_name TEXT NOT NULL DEFAULT 'BẢNG 2',
    team1      JSONB NOT NULL DEFAULT '[]'::jsonb, -- danh sach ten thanh vien doi 1
    team2      JSONB NOT NULL DEFAULT '[]'::jsonb, -- danh sach ten thanh vien doi 2
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Bang tran dau (1 luot danh = 1 dong)
--    side = doi tan cong (1 hoac 2); defender_idx = chi so doi thu ben doi kia
CREATE TABLE IF NOT EXISTS public.team_battle_matches (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    round        INT NOT NULL,             -- vong thu may (1..5)
    side         INT NOT NULL CHECK (side IN (1, 2)),
    attacker_idx INT NOT NULL,             -- chi so thanh vien trong doi tan cong
    defender_idx INT NOT NULL DEFAULT 0,   -- chi so thanh vien doi thu
    stars        INT CHECK (stars IS NULL OR stars BETWEEN 0 AND 3),
    pct          NUMERIC(4,1) CHECK (pct IS NULL OR (pct >= 0 AND pct <= 100)),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT team_battle_matches_unique UNIQUE (round, side, attacker_idx)
);

-- 3. RLS (doc qua client, ghi chi qua API service_role)
ALTER TABLE public.team_battle_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_battle_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read team_battle_state"
    ON public.team_battle_state FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated can read team_battle_matches"
    ON public.team_battle_matches FOR SELECT TO authenticated USING (true);

-- 4. Index
CREATE INDEX IF NOT EXISTS idx_tb_matches_round ON public.team_battle_matches (round, side);
