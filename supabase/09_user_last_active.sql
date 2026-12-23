-- ============================================================
-- Bổ sung cột last_active_at (lần đăng nhập gần nhất) vào profiles
-- Chạy file này 1 lần trong Supabase SQL Editor.
-- ============================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

-- Đồng bộ dữ liệu lần đăng nhập trước đó từ auth.users (nếu có)
UPDATE public.profiles p
SET last_active_at = u.last_sign_in_at
FROM auth.users u
WHERE p.id = u.id
  AND p.last_active_at IS NULL
  AND u.last_sign_in_at IS NOT NULL;
