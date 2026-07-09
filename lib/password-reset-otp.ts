import crypto from 'crypto'
import { query } from '@/lib/db'

export const RESET_OTP_TTL_MINUTES = 10
export const RESET_TOKEN_TTL_MINUTES = 15

export function normalizeEmail(email: unknown) {
  return String(email || '').trim().toLowerCase()
}

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000))
}

export function generateResetToken() {
  return crypto.randomBytes(32).toString('hex')
}

export function hashResetValue(value: string) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

export async function ensurePasswordResetOtpTable() {
  await query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS password_reset_otps (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL,
      profile_id UUID,
      otp_hash TEXT NOT NULL,
      reset_token_hash TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      verified_at TIMESTAMPTZ,
      consumed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS password_reset_otps_email_status_idx
      ON password_reset_otps (email, status, created_at DESC);

    CREATE INDEX IF NOT EXISTS password_reset_otps_reset_token_hash_idx
      ON password_reset_otps (reset_token_hash);
  `)
}

export async function createPasswordResetOtp(email: string, profileId: string | null, otp: string) {
  await ensurePasswordResetOtpTable()

  await query(
    `UPDATE password_reset_otps
     SET status = 'expired'
     WHERE email = $1 AND status IN ('pending', 'verified')`,
    [email]
  )

  const result = await query(
    `INSERT INTO password_reset_otps (email, profile_id, otp_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + ($4::text || ' minutes')::interval)
     RETURNING id, expires_at`,
    [email, profileId, hashResetValue(otp), RESET_OTP_TTL_MINUTES]
  )

  return result.rows[0] as { id: string; expires_at: string }
}

export async function verifyPasswordResetOtp(email: string, otp: string) {
  await ensurePasswordResetOtpTable()

  const result = await query(
    `SELECT id, profile_id, attempts, expires_at
     FROM password_reset_otps
     WHERE email = $1 AND status = 'pending'
     ORDER BY created_at DESC
     LIMIT 1`,
    [email]
  )

  const record = result.rows[0] as { id: string; profile_id: string | null; attempts: number; expires_at: string } | undefined
  if (!record) return { ok: false as const, error: 'No active OTP found. Please request a new OTP.' }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await query(`UPDATE password_reset_otps SET status = 'expired' WHERE id = $1`, [record.id])
    return { ok: false as const, error: 'OTP expired. Please request a new OTP.' }
  }

  if (record.attempts >= 5) {
    await query(`UPDATE password_reset_otps SET status = 'expired' WHERE id = $1`, [record.id])
    return { ok: false as const, error: 'Too many wrong attempts. Please request a new OTP.' }
  }

  if (hashResetValue(otp) !== (await query(`SELECT otp_hash FROM password_reset_otps WHERE id = $1`, [record.id])).rows[0]?.otp_hash) {
    await query(`UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = $1`, [record.id])
    return { ok: false as const, error: 'Invalid OTP.' }
  }

  const resetToken = generateResetToken()
  await query(
    `UPDATE password_reset_otps
     SET status = 'verified',
         reset_token_hash = $2,
         verified_at = NOW(),
         expires_at = NOW() + ($3::text || ' minutes')::interval
     WHERE id = $1`,
    [record.id, hashResetValue(resetToken), RESET_TOKEN_TTL_MINUTES]
  )

  return { ok: true as const, resetToken, profileId: record.profile_id }
}

export async function consumePasswordResetToken(email: string, resetToken: string) {
  await ensurePasswordResetOtpTable()

  const result = await query(
    `SELECT id, profile_id, expires_at
     FROM password_reset_otps
     WHERE email = $1
       AND reset_token_hash = $2
       AND status = 'verified'
       AND consumed_at IS NULL
     ORDER BY verified_at DESC
     LIMIT 1`,
    [email, hashResetValue(resetToken)]
  )

  const record = result.rows[0] as { id: string; profile_id: string | null; expires_at: string } | undefined
  if (!record) return { ok: false as const, error: 'Invalid reset session. Please verify OTP again.' }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await query(`UPDATE password_reset_otps SET status = 'expired' WHERE id = $1`, [record.id])
    return { ok: false as const, error: 'Reset session expired. Please request a new OTP.' }
  }

  await query(
    `UPDATE password_reset_otps
     SET status = 'consumed', consumed_at = NOW()
     WHERE id = $1`,
    [record.id]
  )

  return { ok: true as const, profileId: record.profile_id }
}
