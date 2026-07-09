import crypto from 'crypto'
import { supabaseAdmin } from '@/lib/supabase-admin'

export const RESET_OTP_TTL_MINUTES = 10
export const RESET_TOKEN_TTL_MINUTES = 15

type PasswordResetOtpRow = {
  id: string
  email: string
  profile_id: string | null
  otp_hash: string
  reset_token_hash: string | null
  status: string
  attempts: number
  expires_at: string
  verified_at: string | null
  consumed_at: string | null
  created_at: string
}

function minutesFromNow(minutes: number) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString()
}

function tableMissingError(error: any) {
  if (!error) return null
  const message = String(error.message || '')
  if (error.code === '42P01' || message.includes('password_reset_otps')) {
    return 'Password reset table is missing. Run database/password_reset_otps.sql in Supabase SQL Editor.'
  }
  return message || 'Password reset storage error'
}

function assertNoOtpStorageError(error: any) {
  if (!error) return
  throw new Error(tableMissingError(error) || 'Password reset storage error')
}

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

export async function createPasswordResetOtp(email: string, profileId: string | null, otp: string) {
  const { error: expireError } = await supabaseAdmin
    .from('password_reset_otps')
    .update({ status: 'expired' })
    .eq('email', email)
    .in('status', ['pending', 'verified'])

  assertNoOtpStorageError(expireError)

  const { data, error } = await supabaseAdmin
    .from('password_reset_otps')
    .insert({
      email,
      profile_id: profileId,
      otp_hash: hashResetValue(otp),
      expires_at: minutesFromNow(RESET_OTP_TTL_MINUTES),
    })
    .select('id, expires_at')
    .single()

  assertNoOtpStorageError(error)
  return data as { id: string; expires_at: string }
}

export async function verifyPasswordResetOtp(email: string, otp: string) {
  const { data, error } = await supabaseAdmin
    .from('password_reset_otps')
    .select('id, profile_id, otp_hash, attempts, expires_at')
    .eq('email', email)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  assertNoOtpStorageError(error)

  const record = data as Pick<PasswordResetOtpRow, 'id' | 'profile_id' | 'otp_hash' | 'attempts' | 'expires_at'> | null
  if (!record) return { ok: false as const, error: 'No active OTP found. Please request a new OTP.' }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await supabaseAdmin.from('password_reset_otps').update({ status: 'expired' }).eq('id', record.id)
    return { ok: false as const, error: 'OTP expired. Please request a new OTP.' }
  }

  if ((record.attempts || 0) >= 5) {
    await supabaseAdmin.from('password_reset_otps').update({ status: 'expired' }).eq('id', record.id)
    return { ok: false as const, error: 'Too many wrong attempts. Please request a new OTP.' }
  }

  if (hashResetValue(otp) !== record.otp_hash) {
    await supabaseAdmin
      .from('password_reset_otps')
      .update({ attempts: (record.attempts || 0) + 1 })
      .eq('id', record.id)
    return { ok: false as const, error: 'Invalid OTP.' }
  }

  const resetToken = generateResetToken()
  const { error: updateError } = await supabaseAdmin
    .from('password_reset_otps')
    .update({
      status: 'verified',
      reset_token_hash: hashResetValue(resetToken),
      verified_at: new Date().toISOString(),
      expires_at: minutesFromNow(RESET_TOKEN_TTL_MINUTES),
    })
    .eq('id', record.id)

  assertNoOtpStorageError(updateError)

  return { ok: true as const, resetToken, profileId: record.profile_id }
}

export async function consumePasswordResetToken(email: string, resetToken: string) {
  const { data, error } = await supabaseAdmin
    .from('password_reset_otps')
    .select('id, profile_id, expires_at')
    .eq('email', email)
    .eq('reset_token_hash', hashResetValue(resetToken))
    .eq('status', 'verified')
    .is('consumed_at', null)
    .order('verified_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  assertNoOtpStorageError(error)

  const record = data as Pick<PasswordResetOtpRow, 'id' | 'profile_id' | 'expires_at'> | null
  if (!record) return { ok: false as const, error: 'Invalid reset session. Please verify OTP again.' }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await supabaseAdmin.from('password_reset_otps').update({ status: 'expired' }).eq('id', record.id)
    return { ok: false as const, error: 'Reset session expired. Please request a new OTP.' }
  }

  const { error: consumeError } = await supabaseAdmin
    .from('password_reset_otps')
    .update({
      status: 'consumed',
      consumed_at: new Date().toISOString(),
    })
    .eq('id', record.id)

  assertNoOtpStorageError(consumeError)

  return { ok: true as const, profileId: record.profile_id }
}
