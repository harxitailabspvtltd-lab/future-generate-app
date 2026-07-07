import { NextResponse } from 'next/server'
import { createMailTransporter, getAppUrl, getMailFrom } from '@/lib/email'
import { supabaseAdmin } from '@/lib/supabase-admin'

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
    const { email } = await req.json()
    const normalizedEmail = String(email || '').trim().toLowerCase()

    if (!normalizedEmail) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name')
      .eq('email', normalizedEmail)
      .maybeSingle()

    const appUrl = getAppUrl()
    const { data, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: normalizedEmail,
      options: {
        redirectTo: `${appUrl}/auth/reset-password`
      }
    })

    if (linkError) {
      console.error('Password reset link generation error:', linkError)
      return NextResponse.json({ message: 'If an account exists, a reset link has been sent.' })
    }

    const resetLink = data.properties.action_link
    const fullName = profile?.full_name || 'User'
    const safeFullName = escapeHtml(fullName)
    const transporter = createMailTransporter()

    await transporter.sendMail({
      from: getMailFrom(),
      to: normalizedEmail,
      subject: 'Password Reset Request - F.G.S',
      text: [
        `Dear ${fullName},`,
        '',
        'We received a request to reset the password for your F.G.S account.',
        'Open this secure link to set a new password:',
        resetLink,
        '',
        'If you did not request this reset, you can ignore this email.',
        '',
        'F.G.S - Future Generate School',
        'Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204',
      ].join('\n'),
      html: `
        <div style="font-family: Segoe UI, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.06);">
          <div style="background-color: #1E3A8A; color: #FFD600; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px; letter-spacing: 1px;">F.G.S</h1>
            <p style="margin: 6px 0 0; font-size: 14px; color: #fff;">Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204</p>
          </div>
          <div style="padding: 35px; color: #333; line-height: 1.6;">
            <p style="font-size: 16px;">Dear <strong>${safeFullName}</strong>,</p>
            <p>We received a request to reset the password for your <strong>F.G.S</strong> account.</p>
            <p>Click the button below to set a new password. This secure link can only be used for password recovery.</p>
            <div style="text-align: center; margin: 35px 0;">
              <a href="${resetLink}" style="background-color: #1E3A8A; color: #FFFFFF; padding: 14px 35px; text-decoration: none; border-radius: 8px; font-weight: 700; display: inline-block; font-size: 16px;">Reset My Password</a>
            </div>
            <p style="font-size: 14px; color: #666;">If the button does not work, copy and paste this link into your browser:</p>
            <p style="word-break: break-all; font-size: 12px; color: #475569;">${resetLink}</p>
            <p style="font-size: 14px; color: #666;">If you did not request a password reset, please ignore this email.</p>
            <div style="margin-top: 36px; padding-top: 24px; border-top: 1px solid #eee; font-size: 13px; color: #666;">
              <p style="margin: 0; font-weight: 900; color: #333;">Best Regards,</p>
              <p style="margin: 5px 0; font-weight: 700; color: #1E3A8A;">F.G.S - Future Generate School</p>
              <p style="margin: 2px 0;">Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204</p>
              <p style="margin: 14px 0 4px;">Phone: +91 9756440040</p>
              <p style="margin: 4px 0;">Email: fgstajapur@gmail.com</p>
              <p style="margin: 4px 0;">Website: ${appUrl}</p>
            </div>
          </div>
          <div style="background-color: #f1f5f9; padding: 15px; text-align: center; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">
            (c) ${new Date().getFullYear()} HARXIT TECH - Educational Solutions
          </div>
        </div>
      `
    })

    return NextResponse.json({ message: 'If an account exists, a reset link has been sent.' })
  } catch (error: any) {
    console.error('Password reset API error:', error)
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}
