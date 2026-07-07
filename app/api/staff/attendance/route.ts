import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { validateAttendanceOtpCode } from '@/lib/attendance-qr'

const getIndiaDateTime = () => {
  const now = new Date()
  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const getPart = (type: string) => timeParts.find((part) => part.type === type)?.value || '00'

  return {
    date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now),
    time: `${getPart('hour')}:${getPart('minute')}:${getPart('second')}`,
  }
}

const isAfterCutoff = (time: string, cutoff: string) => {
  const toMinutes = (value: string) => {
    const [hours = '0', minutes = '0'] = value.split(':')
    return (Number(hours) * 60) + Number(minutes)
  }
  return toMinutes(time) > toMinutes(cutoff || '08:00:00')
}

async function saveCheckIn(schoolId: string, staffId: string, staffLateTime: string) {
  const { date, time } = getIndiaDateTime()
  const isLate = isAfterCutoff(time, staffLateTime)
  const status = isLate ? 'late' : 'present'
  const basePayload = { school_id: schoolId, staff_id: staffId, date, status }
  const payloads = [
    { ...basePayload, check_in_time: time, late_time: isLate ? time : null, method: 'OTP' },
    { ...basePayload, check_in_time: time, late_time: isLate ? time : null },
    { ...basePayload, check_in_time: time },
    basePayload,
  ]
  let lastError: any = null

  for (const payload of payloads) {
    const { data, error } = await supabaseAdmin
      .from('staff_attendance')
      .upsert([payload], { onConflict: 'staff_id,date' })
      .select('*')
      .maybeSingle()

    if (!error && data) return data

    lastError = error || new Error('No row returned after upsert')
    const message = String(error?.message || '')
    const canFallback = error?.code === 'PGRST204' || message.includes('column') || message.includes('schema cache')
    if (!canFallback) break
  }

  throw lastError || new Error('Record was not saved')
}

async function saveCheckOut(schoolId: string, staffId: string) {
  const { date, time } = getIndiaDateTime()
  const { data, error } = await supabaseAdmin
    .from('staff_attendance')
    .update({ check_out_time: time })
    .eq('school_id', schoolId)
    .eq('staff_id', staffId)
    .eq('date', date)
    .select('*')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Check-in record was not found')
  return data
}

async function getAuthorizedProfile(accessToken: string): Promise<any> {
  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken)
  if (authError || !authData.user) {
    return { error: NextResponse.json({ error: 'Invalid session' }, { status: 401 }) }
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, school_id, role')
    .eq('id', authData.user.id)
    .maybeSingle()

  if (profileError || !profile) {
    return { error: NextResponse.json({ error: 'Staff profile not found' }, { status: 404 }) }
  }

  return { authUser: authData.user, profile }
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || ''
    const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim()

    if (!accessToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const authorized = await getAuthorizedProfile(accessToken)
    if (authorized.error) return authorized.error

    const { searchParams } = new URL(req.url)
    const schoolId = searchParams.get('school_id')
    const staffId = searchParams.get('staff_id') || undefined
    const month = searchParams.get('month') || undefined
    const mode = searchParams.get('mode') || 'attendance'

    if (!schoolId) {
      return NextResponse.json({ error: 'Missing school_id' }, { status: 400 })
    }

    if (authorized.profile.school_id !== schoolId) {
      return NextResponse.json({ error: 'School mismatch' }, { status: 403 })
    }

    if (staffId && authorized.profile.role !== 'principal' && authorized.profile.role !== 'system_admin' && authorized.profile.id !== staffId) {
      return NextResponse.json({ error: 'Staff mismatch' }, { status: 403 })
    }

    if (mode === 'today') {
      const { date } = getIndiaDateTime()
      const { data, error } = await supabaseAdmin
        .from('staff_attendance')
        .select('*, profiles:staff_id(full_name, role, avatar_url)')
        .eq('school_id', schoolId)
        .eq('date', date)

      if (error) throw error
      return NextResponse.json({ success: true, records: data || [] })
    }

    if (mode === 'week') {
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      const fromDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(sevenDaysAgo)
      const { data, error } = await supabaseAdmin
        .from('staff_attendance')
        .select('date, status, staff_id')
        .eq('school_id', schoolId)
        .gte('date', fromDate)
        .order('date', { ascending: false })

      if (error) throw error
      return NextResponse.json({ success: true, records: data || [] })
    }

    let query = supabaseAdmin
      .from('staff_attendance')
      .select('*')
      .eq('school_id', schoolId)

    if (staffId) query = query.eq('staff_id', staffId)
    if (month) {
      const [year, monthIndex] = month.split('-').map(Number)
      const nextMonth = monthIndex === 12
        ? `${year + 1}-01-01`
        : `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`
      query = query
        .gte('date', `${month}-01`)
        .lt('date', nextMonth)
    }

    const { data, error } = await query.order('date', { ascending: false })
    if (error) throw error

    return NextResponse.json({ success: true, records: data || [] })
  } catch (error: any) {
    console.error('Staff attendance fetch API error:', error?.message || error)
    return NextResponse.json({ error: error?.message || 'Failed to fetch attendance' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || ''
    const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim()

    if (!accessToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const authorized = await getAuthorizedProfile(accessToken)
    if (authorized.error) return authorized.error

    const body = await req.json()
    const action = body.action as 'check_in' | 'check_out'
    const schoolId = body.school_id as string
    const staffId = body.staff_id as string
    const staffLateTime = (body.staff_late_time as string) || '08:00:00'
    const otpCode = (body.otp_code as string) || ''

    if (!action || !schoolId || !staffId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (authorized.authUser.id !== staffId) {
      return NextResponse.json({ error: 'Staff mismatch' }, { status: 403 })
    }

    if (authorized.profile.school_id !== schoolId) {
      return NextResponse.json({ error: 'School mismatch' }, { status: 403 })
    }

    const otpType = action === 'check_in' ? 'CHECK_IN' : 'CHECK_OUT'
    if (!validateAttendanceOtpCode(otpCode, otpType, schoolId)) {
      return NextResponse.json({ error: 'Invalid or expired OTP' }, { status: 403 })
    }

    const record = action === 'check_in'
      ? await saveCheckIn(schoolId, staffId, staffLateTime)
      : await saveCheckOut(schoolId, staffId)

    return NextResponse.json({ success: true, record })
  } catch (error: any) {
    console.error('Staff attendance API error:', error?.message || error)
    return NextResponse.json({ error: error?.message || 'Failed to save attendance' }, { status: 500 })
  }
}
