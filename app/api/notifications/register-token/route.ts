import { supabaseAdmin } from '@/lib/supabase-admin'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const { token, deviceType = 'android', deviceName = 'F.G.S Android App' } = await request.json()
    const authHeader = request.headers.get('authorization') || ''
    const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null

    if (!token || !accessToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken)
    const user = userData?.user

    if (userError || !user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
    }

    const { error } = await supabaseAdmin
      .from('user_push_tokens')
      .upsert({
        user_id: user.id,
        device_token: token,
        device_type: deviceType,
        device_name: deviceName,
        is_active: true,
        last_updated: new Date().toISOString()
      }, {
        onConflict: 'user_id,device_token'
      })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
