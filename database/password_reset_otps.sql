-- Password reset OTP support for production.
-- Run this once in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.password_reset_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  otp_hash TEXT NOT NULL,
  reset_token_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'consumed', 'expired')),
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS password_reset_otps_email_status_idx
  ON public.password_reset_otps (email, status, created_at DESC);

CREATE INDEX IF NOT EXISTS password_reset_otps_reset_token_hash_idx
  ON public.password_reset_otps (reset_token_hash);

ALTER TABLE public.password_reset_otps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No public password reset otp access" ON public.password_reset_otps;
CREATE POLICY "No public password reset otp access"
ON public.password_reset_otps
FOR ALL
USING (false)
WITH CHECK (false);

-- The server uses SUPABASE_SERVICE_ROLE_KEY, so RLS is bypassed securely.
