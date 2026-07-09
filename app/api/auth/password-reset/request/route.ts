import { NextResponse } from 'next/server'
import { createMailTransporter, getAppUrl, getMailFrom } from '@/lib/email'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { createPasswordResetOtp, generateOtp, normalizeEmail, RESET_OTP_TTL_MINUTES } from '@/lib/password-reset-otp'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const email = normalizeEmail(body.email)

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, is_active')
      .eq('email', email)
      .maybeSingle()

    if (profile?.is_active !== false && profile?.id) {
      const otp = generateOtp()
      await createPasswordResetOtp(email, profile.id, otp)

      const fullName = profile.full_name || 'User'
      const safeName = escapeHtml(fullName)
      const appUrl = getAppUrl()
      const transporter = createMailTransporter()

      await transporter.sendMail({
        from: getMailFrom(),
        to: email,
        subject: 'Your F.G.S password reset OTP',
        text: [
          `Dear ${fullName},`,
          '',
          `Your F.G.S password reset OTP is: ${otp}`,
          `This OTP is valid for ${RESET_OTP_TTL_MINUTES} minutes.`,
          '',
          'If you did not request this OTP, please ignore this email.',
          '',
          `Website: ${appUrl}`,
          'F.G.S - Future Generate School'
        ].join('\n'),
        html: `
          <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden">
            <div style="background:#1E3A8A;color:#fff;padding:28px;text-align:center">
              <h1 style="margin:0;color:#FFD600">F.G.S</h1>
              <p style="margin:8px 0 0">Password Reset OTP</p>
            </div>
            <div style="padding:30px;color:#0f172a">
              <p>Dear <strong>${safeName}</strong>,</p>
              <p>Use this OTP to reset your F.G.S account password:</p>
              <div style="font-size:34px;letter-spacing:8px;font-weight:900;color:#1E3A8A;text-align:center;background:#eff6ff;border-radius:14px;padding:18px;margin:24px 0">${otp}</div>
              <p>This OTP is valid for <strong>${RESET_OTP_TTL_MINUTES} minutes</strong>.</p>
              <p style="font-size:13px;color:#64748b">If you did not request this reset, you can ignore this email.</p>
            </div>
            <div style="background:#f8fafc;padding:14px;text-align:center;font-size:11px;color:#64748b">Powered By HARXIT TECH</div>
          </div>
        `
      })
    }

    return NextResponse.json({ message: 'If an account exists, an OTP has been sent.' })
  } catch (error: any) {
    console.error('Password reset OTP request error:', error)
    return NextResponse.json({ error: error?.message || 'Failed to send OTP' }, { status: 500 })
  }
}
