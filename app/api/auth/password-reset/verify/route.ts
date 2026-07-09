import { NextResponse } from 'next/server'
import { normalizeEmail, verifyPasswordResetOtp } from '@/lib/password-reset-otp'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const email = normalizeEmail(body.email)
    const otp = String(body.otp || '').replace(/\D/g, '').slice(0, 6)

    if (!email || otp.length !== 6) {
      return NextResponse.json({ error: 'Valid email and 6 digit OTP are required' }, { status: 400 })
    }

    const result = await verifyPasswordResetOtp(email, otp)
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({ resetToken: result.resetToken, message: 'OTP verified.' })
  } catch (error: any) {
    console.error('Password reset OTP verify error:', error)
    return NextResponse.json({ error: error?.message || 'Failed to verify OTP' }, { status: 500 })
  }
}
