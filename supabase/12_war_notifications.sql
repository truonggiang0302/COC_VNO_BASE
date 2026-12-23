-- ============================================================
-- WAR NOTIFICATIONS (Chống gửi trùng thông báo Telegram)
-- Chạy file này 1 lần trong Supabase SQL Editor.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.war_notified_attacks (
    attack_key TEXT PRIMARY KEY,
    war_type   TEXT NOT NULL CHECK (war_type IN ('cwl', 'classic')),
    war_tag    TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_war_notified_created_at
    ON public.war_notified_attacks (created_at DESC);

ALTER TABLE public.war_notified_attacks ENABLE ROW LEVEL SECURITY;

-- Chỉ API server (service_role) đọc/ghi bảng này.
