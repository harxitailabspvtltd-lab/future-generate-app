import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function POST(req: Request) {
    try {
        const { id, type, schoolId, data } = await req.json()

        if (!id || !type || !schoolId || !data) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        if (type === 'student') {
            const { data: student, error: fetchError } = await supabaseAdmin
                .from('students')
                .select('profile_id')
                .eq('id', id)
                .eq('school_id', schoolId)
                .single()

            if (fetchError || !student) {
                return NextResponse.json({ error: 'Student not found' }, { status: 404 })
            }

            const { email, ...studentData } = data
            const { error: studentError } = await supabaseAdmin
                .from('students')
                .update(studentData)
                .eq('id', id)
                .eq('school_id', schoolId)

            if (studentError) {
                return NextResponse.json({ error: `Student update failed: ${studentError.message}` }, { status: 500 })
            }

            if (student.profile_id) {
                const profileUpdate: any = {
                    full_name: data.full_name,
                    phone: data.parent_phone,
                    address: data.address
                }
                if (email) profileUpdate.email = email

                const { error: profileError } = await supabaseAdmin
                    .from('profiles')
                    .update(profileUpdate)
                    .eq('id', student.profile_id)
                    .eq('school_id', schoolId)

                if (profileError) {
                    return NextResponse.json({ error: `Profile update failed: ${profileError.message}` }, { status: 500 })
                }

                if (email) {
                    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(student.profile_id, {
                        email,
                        email_confirm: true,
                        user_metadata: { name: data.full_name, role: 'parent', school_id: schoolId }
                    })
                    if (authError) {
                        return NextResponse.json({ error: `Auth update failed: ${authError.message}` }, { status: 500 })
                    }
                }
            }

            return NextResponse.json({ success: true })
        }

        if (type === 'teacher' || type === 'assistant' || type === 'accountant') {
            const { data: profile, error: fetchError } = await supabaseAdmin
                .from('profiles')
                .select('id, role')
                .eq('id', id)
                .eq('school_id', schoolId)
                .maybeSingle()

            if (fetchError || !profile) {
                return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
            }

            const { error: profileError } = await supabaseAdmin
                .from('profiles')
                .update(data)
                .eq('id', id)
                .eq('school_id', schoolId)

            if (profileError) {
                return NextResponse.json({ error: `Profile update failed: ${profileError.message}` }, { status: 500 })
            }

            const authUpdate: any = {
                user_metadata: {
                    name: data.full_name,
                    role: profile.role,
                    school_id: schoolId
                }
            }
            if (data.email) {
                authUpdate.email = data.email
                authUpdate.email_confirm = true
            }

            const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(id, authUpdate)
            if (authError) {
                return NextResponse.json({ error: `Auth update failed: ${authError.message}` }, { status: 500 })
            }

            return NextResponse.json({ success: true })
        }

        return NextResponse.json({ error: 'Unsupported user type' }, { status: 400 })
    } catch (error: any) {
        console.error('Update user API error:', error)
        return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
    }
}
