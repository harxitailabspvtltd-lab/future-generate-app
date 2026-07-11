import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

async function deleteWhere(table: string, column: string, value: string) {
    const { error } = await supabaseAdmin.from(table).delete().eq(column, value)
    if (error) console.warn(`Delete skipped for ${table}.${column}:`, error.message)
}

async function setNullWhere(table: string, column: string, value: string) {
    const { error } = await supabaseAdmin.from(table).update({ [column]: null }).eq(column, value)
    if (error) console.warn(`Null update skipped for ${table}.${column}:`, error.message)
}

export async function POST(req: Request) {
    try {
        const authorization = req.headers.get('authorization') || '';
        const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
        if (!accessToken) {
            return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
        }

        const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);
        if (authError || !authData.user) {
            return NextResponse.json({ error: 'Invalid authentication token' }, { status: 401 })
        }

        const body = await req.json();
        const {
            id,
            type, // 'teacher', 'accountant', 'student', 'class'
            schoolId
        } = body;

        if (!id || !type || !schoolId) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        const { data: requester } = await supabaseAdmin
            .from('profiles')
            .select('role, school_id')
            .eq('id', authData.user.id)
            .maybeSingle();
        const allowedRoles = new Set(['principal', 'system_admin', 'school_admin']);
        const isSystemAdmin = requester?.role === 'system_admin';
        if (!requester || !allowedRoles.has(requester.role) || (!isSystemAdmin && requester.school_id !== schoolId)) {
            return NextResponse.json({ error: 'Delete permission denied' }, { status: 403 })
        }

        // 1. If it's a class, just delete from database
        if (type === 'class') {
            const { error: classError } = await supabaseAdmin
                .from('classes')
                .delete()
                .eq('id', id)
                .eq('school_id', schoolId);

            if (classError) {
                return NextResponse.json({ error: `Database Error: ${classError.message}` }, { status: 500 })
            }

            return NextResponse.json({ success: true, message: 'Class deleted successfully' })
        }

        // 2. For users (Teacher, Accountant, Student)
        // Teacher/Accountant id is profile_id. Student id is the student row id.
        let profileId: string | null = id;
        let shouldDeleteProfile = true;
        if (type === 'student') {
            const { data: studentData, error: fetchError } = await supabaseAdmin
                .from('students')
                .select('profile_id')
                .eq('id', id)
                .eq('school_id', schoolId)
                .single();
            
            if (fetchError || !studentData) {
                return NextResponse.json({ error: 'Student not found' }, { status: 404 })
            }
            profileId = studentData.profile_id;

            if (typeof profileId !== "string" || profileId.trim() === "") {
                return NextResponse.json(
                    {
                        success: false,
                        error: "Valid profile ID is required to delete this student.",
                    },
                    { status: 400 }
                );
            }

            await Promise.allSettled([
                deleteWhere('student_history', 'student_id', id),
                deleteWhere('student_documents', 'student_id', id),
                deleteWhere('student_medical_records', 'student_id', id),
                deleteWhere('student_discipline', 'student_id', id),
                deleteWhere('student_portfolio', 'student_id', id),
                deleteWhere('student_attendance', 'student_id', id),
                deleteWhere('attendance', 'student_id', id),
                deleteWhere('homework_submissions', 'student_id', id),
                deleteWhere('assessment_results', 'student_id', id),
                deleteWhere('results', 'student_id', id),
                deleteWhere('board_results', 'student_id', id),
                deleteWhere('fees', 'student_id', id),
                deleteWhere('fee_installments', 'student_id', id),
                deleteWhere('previous_dues', 'student_id', id),
                deleteWhere('scholarships', 'student_id', id),
                deleteWhere('student_fee_structures', 'student_id', id),
                deleteWhere('complaints', 'student_id', id),
                deleteWhere('ai_student_insights', 'student_id', id),
                deleteWhere('hostel_enrollment', 'student_id', id),
                setNullWhere('library_transactions', 'student_id', id)
            ]);

            const { error: studentDeleteError } = await supabaseAdmin
                .from('students')
                .delete()
                .eq('id', id)
                .eq('school_id', schoolId);

            if (studentDeleteError) {
                return NextResponse.json({ error: `Student Delete Error: ${studentDeleteError.message}` }, { status: 500 })
            }

            if (profileId) {
                const { count } = await supabaseAdmin
                    .from('students')
                    .select('id', { count: 'exact', head: true })
                    .eq('profile_id', profileId)
                    .eq('school_id', schoolId);

                shouldDeleteProfile = (count || 0) === 0;
            }
        } else {
            const { data: profile, error: profileFetchError } = await supabaseAdmin
                .from('profiles')
                .select('id')
                .eq('id', profileId)
                .eq('school_id', schoolId)
                .maybeSingle();

            if (profileFetchError || !profile) {
                return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
            }

            if (typeof profileId !== "string" || profileId.trim() === "") {
                return NextResponse.json(
                    {
                        success: false,
                        error: "Valid profile ID is required to delete this user."
                    },
                    { status: 400 }
                );
            }

            await Promise.allSettled([
                deleteWhere('functional_assignments', 'teacher_id', profileId),
                deleteWhere('staff_attendance', 'staff_id', profileId),
                deleteWhere('ai_chat_history', 'user_id', profileId),
                deleteWhere('transport_drivers', 'staff_id', profileId),
                deleteWhere('transport_conductors', 'staff_id', profileId),
                setNullWhere('classes', 'class_teacher_id', profileId),
                setNullWhere('timetables', 'teacher_id', profileId),
                setNullWhere('timetables', 'assistant_id', profileId),
                setNullWhere('homework', 'teacher_id', profileId),
                setNullWhere('exam_sheets', 'teacher_id', profileId),
                setNullWhere('attendance', 'marked_by', profileId),
                setNullWhere('student_attendance', 'marked_by', profileId),
                setNullWhere('staff_attendance', 'marked_by', profileId),
                setNullWhere('complaints', 'target_id', profileId),
                setNullWhere('school_notices', 'created_by', profileId),
                setNullWhere('library_transactions', 'teacher_id', profileId),
                setNullWhere('lab_schedules', 'teacher_id', profileId)
            ]);
        }

        // 3. Delete profile and auth account permanently.
        if (!profileId) {
            return NextResponse.json({ success: true, message: `${type} permanently deleted.` })
        }

        if (shouldDeleteProfile) {
            const { error: profileError } = await supabaseAdmin.from('profiles').delete().eq('id', profileId).eq('school_id', schoolId);
            if (profileError) return NextResponse.json({ error: `Profile Delete Error: ${profileError.message}` }, { status: 500 })

            const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(profileId);
            if (authError) {
                console.error('Auth Delete Error:', authError);
                return NextResponse.json({ error: `Auth Delete Error: ${authError.message}` }, { status: 500 })
            }
        }

        return NextResponse.json({
            success: true,
            message: `${type.charAt(0).toUpperCase() + type.slice(1)} permanently deleted.`
        })

    } catch (error: any) {
        console.error('API Error:', error)
        return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
    }
}
