import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { consumePasswordResetToken, normalizeEmail } from '@/lib/password-reset-otp'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const email = normalizeEmail(body.email)
    const resetToken = String(body.resetToken || '')
    const password = String(body.password || '')
    const confirmPassword = String(body.confirmPassword || '')

    if (!email || !resetToken) {
      return NextResponse.json({ error: 'Reset session is required' }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    if (password !== confirmPassword) {
      return NextResponse.json({ error: 'Passwords do not match' }, { status: 400 })
    }

    const tokenResult = await consumePasswordResetToken(email, resetToken)
    if (!tokenResult.ok) {
      return NextResponse.json({ error: tokenResult.error }, { status: 400 })
    }

    const profileId = tokenResult.profileId
    if (!profileId) {
      return NextResponse.json({ error: 'Account profile not found' }, { status: 404 })
    }

    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(profileId, {
      password,
    })

    if (authError) {
      console.error('Supabase password update error:', authError)
      return NextResponse.json({ error: authError.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Password updated successfully.' })
  } catch (error: any) {
    console.error('Password reset confirm error:', error)
    return NextResponse.json({ error: error?.message || 'Failed to update password' }, { status: 500 })
  }
}
