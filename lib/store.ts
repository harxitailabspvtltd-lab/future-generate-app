import { create } from 'zustand'
import { supabase } from './supabase'
import { toast } from 'sonner'

export type UserRole = 'principal' | 'teacher' | 'accountant' | 'parent' | 'assistant' | 'system_admin' | 'warden' | 'driver'

export interface AdmissionApplication {
  id: string;
  first_name: string;
  last_name: string;
  gender: string;
  dob: string;
  applying_for_class: string;
  phone: string;
  email?: string;
  father_name: string;
  mother_name: string;
  status: 'Pending' | 'Exam Scheduled' | 'Verified' | 'Approved' | 'Waitlisted' | 'Rejected' | 'Admitted';
  created_at: string;
}

export interface StaffProfile {
  id: string;
  school_id: string;
  role: string;
  full_name: string;
  email: string;
  phone?: string;
  address?: string;
  specialization?: string;
  avatar_url?: string;
  created_at: string;
}

interface User { id: string; name: string; email: string; role: UserRole; phone?: string; address?: string; schoolId?: string; schoolName?: string; schoolLogo?: string; periodsPerDay?: number; periodDuration?: number; lunchDuration?: number; schoolStartTime?: string; staffLateTime?: string; avatar_url?: string; avatar?: string; selectedStudentId?: string; sessionId?: string; signature?: string; children?: any[]; assignments?: { role_type: string; target_id?: string }[]; }

interface AuthState { user: User | null; isAuthenticated: boolean; isLoading: boolean; login: (email: string, password: string) => Promise<boolean>; resetPassword: (email: string) => Promise<boolean>; logout: () => void; checkUser: () => Promise<void>; refreshUser: () => Promise<void>; setSelectedStudent: (studentId: string) => void; setChildren: (children: any[]) => void; updateSchoolPeriods: (periods: number) => Promise<boolean>; updateSchoolTimetableSettings: (data: any) => Promise<boolean>; updateStaffLateTime: (time: string) => Promise<boolean>; }

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, isAuthenticated: false, isLoading: true,
  setSelectedStudent: (id) => set((s) => ({ user: s.user ? { ...s.user, selectedStudentId: id } : null })),
  setChildren: (c) => set((s) => ({ user: s.user ? { ...s.user, children: c } : null })),
  checkUser: async () => {
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error("Session error:", sessionError);
        if (sessionError.message.includes("Refresh Token")) {
          await supabase.auth.signOut();
        }
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      if (!session) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      // Fetch profile with school status
      const { data: p, error: pError } = await supabase
        .from('profiles')
        .select('*, schools(*)')
        .eq('id', session.user.id)
        .maybeSingle();

      if (pError || !p) {
        console.error("Profile fetch error:", pError);
        await supabase.auth.signOut();
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      // 1. Check if profile is active
      if (!p.is_active) {
        toast.error("Your account has been deactivated. Please contact your administrator.");
        await supabase.auth.signOut();
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      // 2. Check school status
      const schoolStatus = p.schools?.status || 'pending';
      
      if (schoolStatus !== 'verified') {
        let errorMsg = "Your school account is not active.";
        if (schoolStatus === 'pending') {
          errorMsg = "Your school registration is pending verification.";
        } else if (schoolStatus === 'deactivated') {
          errorMsg = "Your school has been deactivated. Access is restricted.";
        } else if (schoolStatus === 'rejected') {
          errorMsg = "Your school registration was rejected.";
        }
        
        toast.error(errorMsg);
        await supabase.auth.signOut();
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      // If all checks pass, set user state
      let kids: any[] = [];
      if (p.role === 'parent' || p.role === 'student') {
        const { data: s } = await supabase.from('students').select('*').eq('profile_id', p.id);
        kids = s || [];
      }

      // Fetch functional assignments
      let assigns: any[] = [];
      const { data: a } = await supabase.from('functional_assignments').select('role_type, target_id').eq('teacher_id', p.id);
      assigns = a || [];

      // Fetch active session for the school
      let activeSessionId: string | null = null;
      if (p.school_id) {
        const { data: activeSession } = await supabase
          .from('academic_sessions')
          .select('id')
          .eq('school_id', p.school_id)
          .eq('is_active', true)
          .maybeSingle();
        activeSessionId = activeSession?.id || null;
      }

      set({
        user: {
          id: p.id,
          email: session.user.email || '',
          name: p.full_name,
          role: p.role as UserRole,
          schoolId: p.school_id,
          avatar_url: p.avatar_url,
          phone: p.phone,
          address: p.address,
          schoolName: p.schools?.name,
          schoolLogo: p.schools?.logo_url,
          periodsPerDay: p.schools?.periods_per_day || 8,
          periodDuration: p.schools?.period_duration || 45,
          lunchDuration: p.schools?.lunch_duration || 30,
          schoolStartTime: p.schools?.school_start_time || '08:00:00',
          staffLateTime: p.schools?.staff_late_time || '08:00:00',
          signature: p.signature,
          children: kids,
          selectedStudentId: kids[0]?.id,
          assignments: assigns,
          sessionId: activeSessionId || undefined
        },
        isAuthenticated: true,
        isLoading: false
      });
    } catch (err) {
      console.error("Auth check error:", err);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
  login: async (e, p) => {
    set({ isLoading: true });
    const { error } = await supabase.auth.signInWithPassword({ email: e, password: p });
    if (error) {
      toast.error(error.message);
      set({ isLoading: false });
      return false;
    }
    await get().checkUser();
    const isAuth = get().isAuthenticated;
    set({ isLoading: false });
    return isAuth;
  },
  resetPassword: async (e) => {
    const response = await fetch('/api/auth/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e })
    });
    return response.ok;
  },
  refreshUser: async () => { await get().checkUser() },
  updateSchoolPeriods: async (p) => { const { user } = get(); if (!user?.schoolId) return false; const { error } = await supabase.from('schools').update({ periods_per_day: p }).eq('id', user.schoolId); if (!error) set({ user: { ...user, periodsPerDay: p } }); return !error; },
  updateSchoolTimetableSettings: async (d) => { const { user } = get(); if (!user?.schoolId) return false; const { error } = await supabase.from('schools').update({ period_duration: d.periodDuration, lunch_duration: d.lunchDuration, school_start_time: d.schoolStartTime }).eq('id', user.schoolId); if (!error) set({ user: { ...user, ...d } }); return !error; },
  updateStaffLateTime: async (time) => {
    const { user } = get();
    if (!user?.schoolId) return false;
    const { error } = await supabase.from('schools').update({ staff_late_time: time }).eq('id', user.schoolId);
    if (!error) {
      set({ user: { ...user, staffLateTime: time } });
      return true;
    }
    console.error("Staff late time save error:", error.message);
    if (error.message?.includes("staff_late_time") || error.code === "PGRST204") {
      toast.error("Database migration needed: add schools.staff_late_time first.");
    } else {
      toast.error(`Failed to save staff late time: ${error.message}`);
    }
    return false;
  },
  logout: async () => { await supabase.auth.signOut(); set({ user: null, isAuthenticated: false }); }
}))


// --- System Admin Stores ---
export const useSystemAdminStore = create<any>((set, get) => ({
  stats: { totalSchools: 0, activeSchools: 0, pendingVerifications: 0, totalStudents: 0, totalTeachers: 0, totalRevenue: 0, history: { schoolGrowth: [] } }, isLoading: false,
  fetchStats: async () => {
    set({ isLoading: true });
    const [s, st, t, f] = await Promise.all([supabase.from('schools').select('*'), supabase.from('students').select('id, created_at', { count: 'exact' }), supabase.from('profiles').select('id').eq('role', 'teacher'), supabase.from('fees').select('amount')]);
    set({ stats: { totalSchools: s.data?.length || 0, activeSchools: s.data?.filter(x => x.status === 'verified').length || 0, pendingVerifications: s.data?.filter(x => x.status === 'pending').length || 0, totalStudents: st.count || 0, totalTeachers: t.data?.length || 0, totalRevenue: f.data?.reduce((a, b) => a + Number(b.amount), 0) || 0, history: { schoolGrowth: [] } }, isLoading: false });
  },
  subscribe: () => {
    const channel = supabase.channel('system_admin_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'schools' }, () => get().fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => get().fetchStats())
      .subscribe();
    return () => supabase.removeChannel(channel)
  }
}))

export const useSchoolStore = create<any>((set, get) => ({
  schools: [], isLoading: false,
  fetchSchools: async () => {
    set({ isLoading: true }); const { data: sd } = await supabase.from('schools').select('*').order('created_at', { ascending: false });
    const [pr, st] = await Promise.all([supabase.from('profiles').select('school_id, full_name, role'), supabase.from('students').select('school_id')]);
    set({ schools: (sd || []).map(s => ({ id: s.id, name: s.name, code: s.school_code, status: s.status, students: st.data?.filter(x => x.school_id === s.id).length || 0, teachers: pr.data?.filter(x => x.school_id === s.id && x.role === 'teacher').length || 0 })), isLoading: false });
  },
  updateSchoolStatus: async (id, s) => { const { error } = await supabase.from('schools').update({ status: s }).eq('id', id); if (!error) get().fetchSchools(); return !error; },
  subscribeToSchools: () => { const channel = supabase.channel('schools_all_sync').on('postgres_changes', { event: '*', schema: 'public', table: 'schools' }, () => get().fetchSchools()).subscribe(); return () => supabase.removeChannel(channel) }
}))

// --- Core Management Stores ---
export const useTeacherStore = create<any>((set, get) => ({
  teachers: [], assistants: [], isLoading: false,
  fetchTeachers: async (sid) => { 
    set({ isLoading: true }); 
    const [tRes, aRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('school_id', sid).eq('role', 'teacher'),
      supabase.from('profiles').select('*').eq('school_id', sid).eq('role', 'assistant')
    ]); 
    
    const mapStaff = (data: any) => (data || []).map((t: any) => ({ 
      id: t.id, 
      name: t.full_name, 
      subject: t.specialization || 'General', 
      status: t.is_active ? 'active' : 'inactive',
      phone: t.phone,
      email: t.email,
      address: t.address,
      avatar_url: t.avatar_url,
      is_active: t.is_active,
      createdAt: t.created_at
    }));

    set({ 
      teachers: mapStaff(tRes.data), 
      assistants: mapStaff(aRes.data),
      isLoading: false 
    }); 
  },
  addTeacher: async (sid, d) => { try { const r = await fetch('/api/school/admin/create-user', { method: 'POST', body: JSON.stringify({ ...d, role: d.role || 'teacher', school_id: sid, full_name: d.name, specialization: d.subject }) }); if (r.ok) get().fetchTeachers(sid); return r.ok; } catch (e) { console.error("Add teacher error:", e); return false; } },
  updateTeacher: async (sid, tid, d) => {
    const { error } = await supabase.from('profiles').update(d).eq('id', tid);
    if (!error) get().fetchTeachers(sid);
    return !error;
  },
  updateTeacherStatus: async (sid, tid, isActive) => {
    const { error } = await supabase.from('profiles').update({ is_active: isActive }).eq('id', tid);
    if (!error) get().fetchTeachers(sid);
    return !error;
  },
  deleteTeacher: async (sid, tid) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/school/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ id: tid, type: 'teacher', schoolId: sid })
      });
      if (r.ok) get().fetchTeachers(sid);
      return r.ok;
    } catch (e) {
      console.error("Delete teacher error:", e);
      return false;
    }
  },
  subscribe: (sid) => { const ch = supabase.channel(`teachers_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `school_id=eq.${sid}` }, () => get().fetchTeachers(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useStudentStore = create<any>((set, get) => ({
  students: [], isLoading: false,
  fetchStudents: async (sid, cid) => { 
    set({ isLoading: true }); 
    
    let q = supabase.from('students').select('*, profiles:profile_id(email)').eq('school_id', sid); 
    if (cid && cid !== 'all') {
      if (Array.isArray(cid)) {
        q = q.in('class_id', cid);
      } else {
        q = q.eq('class_id', cid); 
      }
    }
    
    const { data, error } = await q.order('full_name', { ascending: true }); 
    if (error) {
      console.error("Fetch students error detail:", error.message);
    }
    
    // Map data correctly to UI expectations
    const mapped = (data || []).map((s: any) => ({ 
      ...s, 
      id: s.id, 
      name: s.full_name || s.name || "Unknown", 
      class: s.class_name, 
      class_id: s.class_id, 
      roll: s.roll_number, 
      email: s.email || s.profiles?.email,
      status: s.status 
    }));
    
    set({ students: mapped, isLoading: false }); 
  },
  addStudent: async (sid, d, ss) => {
    try {
      const r = await fetch('/api/school/admin/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...d, role: 'parent', school_id: sid, full_name: d.name, session_id: ss })
      });
      if (r.ok) {
        get().fetchStudents(sid);
        return { success: true };
      }
      const errData = await r.json().catch(() => ({}));
      return { success: false, error: errData.error || 'Failed to admit student.' };
    } catch (e: any) {
      console.error("Add student error:", e);
      return { success: false, error: e.message || 'An unexpected error occurred.' };
    }
  },
  fetchStudentDetails: async (stid) => { const [docs, med, disc, port, hist] = await Promise.all([supabase.from('student_documents').select('*').eq('student_id', stid).order('uploaded_at', { ascending: false }), supabase.from('student_medical_records').select('*').eq('student_id', stid).order('record_date', { ascending: false }), supabase.from('student_discipline').select('*').eq('student_id', stid).order('incident_date', { ascending: false }), supabase.from('student_portfolio').select('*').eq('student_id', stid).order('achievement_date', { ascending: false }), supabase.from('student_history').select('*').eq('student_id', stid).order('event_date', { ascending: false })]); return { documents: docs.data || [], medical: med.data || [], discipline: disc.data || [], portfolio: port.data || [], history: hist.data || [] } },
  addStudentDocument: async (sid, d) => { const { error } = await supabase.from('student_documents').insert([{ ...d, school_id: sid }]); return !error; },
  deleteStudent: async (sid, stid) => { 
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/school/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token || ''}` },
        body: JSON.stringify({ id: stid, type: 'student', schoolId: sid })
      });
      if (r.ok) get().fetchStudents(sid);
      return r.ok;
    } catch (e) {
      console.error("Delete student error:", e);
      return false;
    }
  },
  findSiblingByEmail: async (email, sid) => {
    const { data: profile } = await supabase.from('profiles').select('id').eq('email', email).eq('school_id', sid).maybeSingle();
    if (!profile) return null;
    const { data: sibling } = await supabase.from('students').select('*').eq('profile_id', profile.id).limit(1).maybeSingle();
    return sibling;
  },
  addMedicalRecord: async (sid, d) => { const { error } = await supabase.from('student_medical_records').insert([{ ...d, school_id: sid }]); return !error; },
  addDisciplineRecord: async (sid, d) => { const { error } = await supabase.from('student_discipline').insert([{ ...d, school_id: sid }]); return !error; },
  addPortfolioItem: async (sid, d) => { const { error } = await supabase.from('student_portfolio').insert([{ ...d, school_id: sid }]); return !error; },
  promoteStudent: async (sid, stid, newClassId, newClassName, newSessionId) => {
    console.log("Promote Request:", { sid, stid, newClassId, newClassName, newSessionId });
    set({ isLoading: true });
    try {
      // 1. Update Student Table
      // Removed updated_at to fix "column not found" error, as some schemas might miss it
      const { data, error: updErr } = await supabase.from('students').update({
        class_id: newClassId,
        class_name: newClassName,
        session_id: newSessionId
      }).eq('id', stid).select();

      if (updErr) {
        console.error("Student Update Error Code:", updErr.code);
        console.error("Student Update Error Message:", updErr.message);
        console.error("Student Update Error Details:", updErr.details);
        throw new Error(updErr.message || "Database update failed");
      }

      if (!data || data.length === 0) {
        throw new Error("Student record not found or you don't have permission to update it.");
      }

      console.log("Student updated, proceeding with data reset...");

      // 2. Preserve all session-linked academic records. Current-session screens
      // already filter by class/session/date, so historical rows must never be deleted.

      // 3. Log History
      const { error: histErr } = await supabase.from('student_history').insert([{
        student_id: stid,
        school_id: sid,
        event_type: 'Promotion',
        remarks: `Promoted to ${newClassName}. Previous session records preserved.`
      }]);

      if (histErr) console.error("History Log Error:", histErr.message);

      get().fetchStudents(sid);
      set({ isLoading: false });
      return true;
    } catch (err: any) {
      const finalMsg = err.message || "Unknown error occurred";
      console.error("Promotion Final Error:", finalMsg);
      toast.error("Promotion failed: " + finalMsg);
      set({ isLoading: false });
      return false;
    }
  },
  updateStudent: async (sid, stid, d) => {
    const { error } = await supabase.from('students').update(d).eq('id', stid);
    if (!error) get().fetchStudents(sid);
    return !error;
  },
  transferStudent: async (sid, stid, reason) => {
    const { data: student } = await supabase.from('students').select('profile_id').eq('id', stid).single();
    if (student?.profile_id) {
      await supabase.from('profiles').update({ is_active: false }).eq('id', student.profile_id);
    }
    const { error } = await supabase.from('students').update({ status: 'transferred' }).eq('id', stid);
    if (!error) {
      await supabase.from('student_history').insert([{ student_id: stid, school_id: sid, event_type: 'Transfer', remarks: reason }]);
      get().fetchStudents(sid);
    }
    return !error;
  },
  restoreTransferredStudent: async (sid, stid) => {
    const { data: student } = await supabase.from('students').select('profile_id, class_name').eq('id', stid).eq('school_id', sid).single();
    if (student?.profile_id) {
      await supabase.from('profiles').update({ is_active: true }).eq('id', student.profile_id).eq('school_id', sid);
    }
    const { error } = await supabase.from('students').update({ status: 'active' }).eq('id', stid).eq('school_id', sid);
    if (!error) {
      await supabase.from('student_history').insert([{
        student_id: stid,
        school_id: sid,
        event_type: 'Transfer Rollback',
        remarks: `Restored to active student record${student?.class_name ? ` in ${student.class_name}` : ''}. No data was deleted or reset.`
      }]);
      get().fetchStudents(sid);
    }
    return !error;
  },
  subscribe: (sid, cid) => { const ch = supabase.channel(`students_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'students', filter: `school_id=eq.${sid}` }, () => get().fetchStudents(sid, cid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useClassStore = create<any>((set, get) => ({
  classes: [], isLoading: false,
  fetchClasses: async (sid) => { 
    set({ isLoading: true }); 
    const { data, error } = await supabase.from('classes').select('*').eq('school_id', sid); 
    if (error) {
      console.error("Fetch classes error:", error);
      toast.error("Database error (Classes): " + error.message);
    }
    set({ classes: data || [], isLoading: false }); 
  },
  fetchClassByTeacher: async (sid, tid) => { 
    set({ isLoading: true }); 
    
    // 1. Get classes where teacher is Class Teacher
    const { data: ctClasses } = await supabase.from('classes').select('id').eq('school_id', sid).eq('class_teacher_id', tid);
    
    // 2. Get classes where teacher has first period
    const { data: ttEntries } = await supabase.from('timetables')
      .select('class_id')
      .eq('school_id', sid)
      .eq('period_number', 1)
      .or(`teacher_id.eq.${tid},assistant_id.eq.${tid}`);
    
    const ttClassIds = Array.from(new Set(ttEntries?.map(e => e.class_id) || []));
    
    // 3. Get classes where teacher is assigned as assistant
    const { data: faEntries } = await supabase.from('functional_assignments')
      .select('target_id')
      .eq('school_id', sid)
      .eq('teacher_id', tid)
      .eq('role_type', 'assistant');
    
    const faClassIds = Array.from(new Set(faEntries?.map(e => e.target_id) || []));

    // Combine all unique IDs
    const allClassIds = Array.from(new Set([
      ...(ctClasses?.map(c => c.id) || []),
      ...ttClassIds,
      ...faClassIds
    ])).filter(id => !!id);

    if (allClassIds.length === 0) {
      set({ classes: [], isLoading: false });
      return;
    }

    const { data } = await supabase.from('classes').select('*').in('id', allClassIds);
    set({ classes: data || [], isLoading: false }); 
  },
  addClass: async (sid, d) => { const { error } = await supabase.from('classes').insert([{ ...d, school_id: sid }]); if (!error) get().fetchClasses(sid); return !error; },
  assignTeacherToClass: async (cid, tid) => {
    const { error } = await supabase
      .from('classes')
      .update({ class_teacher_id: tid || null })
      .eq('id', cid);
    if (!error) {
      const cls = get().classes.find((c: any) => c.id === cid);
      if (cls?.school_id) get().fetchClasses(cls.school_id);
    }
    return !error;
  },
  deleteClass: async (sid, cid) => {
    const { error } = await supabase
      .from('classes')
      .delete()
      .eq('school_id', sid)
      .eq('id', cid);
    if (!error) {
      get().fetchClasses(sid);
    }
    return !error;
  },
  subscribe: (sid, tid) => { const ch = supabase.channel(`classes_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'classes', filter: `school_id=eq.${sid}` }, () => { if (tid) get().fetchClassByTeacher(sid, tid); else get().fetchClasses(sid); }).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useAccountantStore = create<any>((set, get) => ({
  accountants: [], isLoading: false,
  fetchAccountants: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('profiles').select('*').eq('school_id', sid).eq('role', 'accountant'); set({ accountants: (data || []).map((a: any) => ({ id: a.id, name: a.full_name, phone: a.phone, email: a.email, address: a.address, avatar_url: a.avatar_url, createdAt: a.created_at })), isLoading: false }); },
  addAccountant: async (sid, d) => { try { const r = await fetch('/api/school/admin/create-user', { method: 'POST', body: JSON.stringify({ ...d, role: 'accountant', school_id: sid, full_name: d.name }) }); if (r.ok) get().fetchAccountants(sid); return r.ok; } catch (e) { console.error("Add accountant error:", e); return false; } },
  updateAccountant: async (sid, tid, d) => {
    const { error } = await supabase.from('profiles').update(d).eq('id', tid);
    if (!error) get().fetchAccountants(sid);
    return !error;
  },
  deleteAccountant: async (sid, id) => {
    const { error } = await supabase.from('profiles').update({ is_active: false }).eq('id', id);
    if (!error) get().fetchAccountants(sid);
    return !error;
  },
  subscribe: (sid) => { const ch = supabase.channel(`accs_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `school_id=eq.${sid}` }, () => get().fetchAccountants(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

// --- Operations & Logistics Stores ---
export const useTimetableStore = create<any>((set, get) => ({
  entries: [], rooms: [], isLoading: false,
  fetchRooms: async (sid) => { const { data } = await supabase.from('rooms').select('*').eq('school_id', sid); set({ rooms: data || [] }); },
  addRoom: async (sid, d) => { const { error } = await supabase.from('rooms').insert([{ ...d, school_id: sid }]); if (!error) get().fetchRooms(sid); return !error; },
  fetchTimetable: async (sid, cid) => { set({ isLoading: true }); let q = supabase.from('timetables').select(`*, classes:class_id (name, section), profiles:teacher_id (full_name), assistant:assistant_id (full_name)`).eq('school_id', sid); if (cid) q = q.eq('class_id', cid); const { data } = await q; set({ entries: data || [], isLoading: false }); },
  fetchTeacherTimetable: async (sid, tid) => { set({ isLoading: true }); const { data } = await supabase.from('timetables').select(`*, classes:class_id (name, section), assistant:assistant_id (full_name)`).eq('school_id', sid).eq('teacher_id', tid); set({ entries: data || [], isLoading: false }); },
  fetchAssistantTimetable: async (sid, aid) => { set({ isLoading: true }); const { data } = await supabase.from('timetables').select(`*, classes:class_id (name, section), profiles:teacher_id (full_name)`).eq('school_id', sid).eq('assistant_id', aid); set({ entries: data || [], isLoading: false }); },
  updateEntry: async (id, d) => {
    const { error } = await supabase
      .from('timetables')
      .update(d)
      .eq('id', id);
    if (error) {
      console.error("Timetable updateEntry error:", error);
      toast.error("Schedule Conflict: " + error.message);
    }
    return !error;
  },
  addEntry: async (d) => { 
    const { error } = await supabase
      .from('timetables')
      .upsert([d], { onConflict: 'school_id,class_id,day_of_week,period_number' }); 
    if (error) {
      console.error("Timetable addEntry error:", error);
      toast.error("Schedule Conflict: " + error.message);
    }
    return !error; 
  },
  deleteEntry: async (id) => { const { error } = await supabase.from('timetables').delete().eq('id', id); return !error; },
  subscribe: (sid, cid, tid, aid) => { 
    const ch = supabase.channel(`tt_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'timetables', filter: `school_id=eq.${sid}` }, () => {
        if (cid) get().fetchTimetable(sid, cid);
        else if (tid) get().fetchTeacherTimetable(sid, tid);
        else if (aid) get().fetchAssistantTimetable(sid, aid);
        else get().fetchTimetable(sid);
      })
      .subscribe(); 
    return () => supabase.removeChannel(ch) 
  }
}))

export const useFeeStore = create<any>((set, get) => ({
  transactions: [], pendingPayments: [], categories: [], feeTypes: [], installments: [], allInstallments: [], scholarships: [], previousDues: [], studentFeeStructure: null, isLoading: false,
  fetchFees: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('fees').select(`*, students:student_id (full_name)`).eq('school_id', sid).order('created_at', { ascending: false }); set({ transactions: (data || []).map((f: any) => ({ ...f, student_name: f.students?.full_name })), isLoading: false }); },
  fetchPendingPayments: async (sid) => {
    const { data, error } = await supabase
      .from('fee_payment_approvals')
      .select(`*, students:student_id (full_name, class_name, roll_number, parent_phone), requester:requested_by (full_name, email)`)
      .eq('school_id', sid)
      .order('created_at', { ascending: false });
    if (error) {
      console.error("Fetch pending payments error:", error.message);
      set({ pendingPayments: [] });
      return;
    }
    set({
      pendingPayments: (data || []).map((p: any) => ({
        ...p,
        student_name: p.students?.full_name,
        student_class: p.students?.class_name,
        student_roll: p.students?.roll_number,
        student_phone: p.students?.parent_phone,
        requested_by_name: p.requester?.full_name,
        requested_by_email: p.requester?.email
      }))
    });
  },
  fetchAllInstallments: async (sid) => { const { data } = await supabase.from('fee_installments').select('*').eq('school_id', sid); set({ allInstallments: data || [] }); },
  fetchFeeCategories: async (sid) => { const { data } = await supabase.from('fee_categories').select('*').eq('school_id', sid); set({ categories: data || [] }); },
  fetchFeeTypes: async (sid) => { const { data } = await supabase.from('fee_types').select('*').eq('school_id', sid).eq('is_active', true); set({ feeTypes: data || [] }); },
  fetchScholarships: async (sid) => { const { data } = await supabase.from('scholarships').select('*').eq('school_id', sid); set({ scholarships: data || [] }); },
  fetchStudentFeeDetails: async (sid, stid) => { 
    set({ isLoading: true, installments: [], previousDues: [], studentFeeStructure: null }); 
    const [inst, dues, structure] = await Promise.all([
      supabase.from('fee_installments').select('*').eq('student_id', stid).order('due_date', { ascending: true }), 
      supabase.from('previous_dues').select('*').eq('student_id', stid).maybeSingle(), 
      supabase.from('student_fee_structures').select('*').eq('student_id', stid).maybeSingle()
    ]); 
    set({ installments: inst.data || [], previousDues: dues.data ? [dues.data] : [], studentFeeStructure: structure.data || null, isLoading: false }); 
  },
  collectFee: async (sid, d) => { 
    // Clean data and map fields
    const payload = {
      school_id: sid,
      student_id: d.student_id,
      amount: d.amount,
      payment_mode: d.payment_mode,
      status: d.status || 'paid',
      remarks: d.remarks || d.remark || '', // Map remark to remarks
      fee_breakout: d.fee_breakout || null
    };

    const { data, error } = await supabase.from('fees').insert([payload]).select().single(); 
    
    if (error) {
      console.error("Collect Fee Error:", error.message);
      toast.error("Collection Failed: " + error.message);
      return false;
    }

    if (d.installment_ids && d.installment_ids.length > 0) {
      await supabase.from('fee_installments').update({ status: 'Paid' }).in('id', d.installment_ids); 
    }
    
    return true; 
  },
  requestPaymentApproval: async (sid, d) => {
    const { user } = useAuthStore.getState();
    const payload = {
      school_id: sid,
      student_id: d.student_id,
      amount: d.amount,
      payment_mode: d.payment_mode,
      remarks: d.remarks || d.remark || '',
      fee_breakout: d.fee_breakout || null,
      requested_by: user?.id || null,
      status: 'pending'
    };

    const { error } = await supabase.from('fee_payment_approvals').insert([payload]);
    if (error) {
      console.error("Payment approval request error:", error.message);
      toast.error("Approval request failed: " + error.message);
      return false;
    }
    await get().fetchPendingPayments(sid);
    return true;
  },
  approvePaymentApproval: async (sid, requestId, reviewerId) => {
    const { data: req, error: reqError } = await supabase
      .from('fee_payment_approvals')
      .select('*')
      .eq('id', requestId)
      .eq('school_id', sid)
      .eq('status', 'pending')
      .maybeSingle();

    if (reqError || !req) {
      toast.error("Payment request not found or already reviewed.");
      return false;
    }

    const paymentOk = await get().collectFee(sid, {
      student_id: req.student_id,
      amount: req.amount,
      payment_mode: req.payment_mode,
      status: 'paid',
      remarks: req.remarks || 'Approved by admin',
      fee_breakout: req.fee_breakout
    });
    if (!paymentOk) return false;

    const { error } = await supabase
      .from('fee_payment_approvals')
      .update({ status: 'verified', reviewed_by: reviewerId, reviewed_at: new Date().toISOString() })
      .eq('id', requestId);

    if (error) {
      toast.error("Payment saved, but approval status update failed.");
      return false;
    }
    await Promise.all([get().fetchPendingPayments(sid), get().fetchFees(sid)]);
    return true;
  },
  rejectPaymentApproval: async (sid, requestId, reviewerId, reason = '') => {
    const { error } = await supabase
      .from('fee_payment_approvals')
      .update({ status: 'rejected', reviewed_by: reviewerId, reviewed_at: new Date().toISOString(), rejection_reason: reason })
      .eq('id', requestId)
      .eq('school_id', sid)
      .eq('status', 'pending');
    if (error) {
      toast.error("Reject failed: " + error.message);
      return false;
    }
    await get().fetchPendingPayments(sid);
    return true;
  },
  saveStudentFeeStructure: async (sid, stid, d) => { 
    const annualFee = Math.max(0, parseFloat(d.monthlyFee || "0"));
    const annualBusFee = Math.max(0, parseFloat(d.busFee || "0"));
    let { error } = await supabase.from('student_fee_structures').upsert({ 
      student_id: stid, 
      school_id: sid,
      annual_fee: annualFee,
      annual_bus_fee: annualBusFee,
      monthly_fee: annualFee,
      practical_fee: parseFloat(d.practicalFee || "0"),
      building_fee: parseFloat(d.buildingFee || "0"),
      electric_fee: parseFloat(d.electricFee || "0"),
      bus_fee: annualBusFee,
      discount_amount: Math.max(0, parseFloat(d.discountAmount || "0")),
      discount_reason: d.discountReason?.trim() || null,
      updated_at: new Date().toISOString()
    }, { onConflict: 'student_id' }); 
    if (error && (error.code === 'PGRST204' || error.code === '42703')) {
      const fallback = await supabase.from('student_fee_structures').upsert({
        student_id: stid,
        school_id: sid,
        monthly_fee: annualFee,
        practical_fee: parseFloat(d.practicalFee || "0"),
        building_fee: parseFloat(d.buildingFee || "0"),
        electric_fee: parseFloat(d.electricFee || "0"),
        bus_fee: annualBusFee,
        discount_amount: Math.max(0, parseFloat(d.discountAmount || "0")),
        discount_reason: d.discountReason?.trim() || null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'student_id' });
      error = fallback.error;
    }
    if (error) {
      console.error("Save student fee structure error:", error.message);
      toast.error("Fee structure save failed: " + error.message);
    }
    return !error; 
  },
  updatePreviousDue: async (sid, stid, amt) => { const { error } = await supabase.from('previous_dues').upsert({ school_id: sid, student_id: stid, amount: parseFloat(amt), updated_at: new Date().toISOString() }, { onConflict: 'student_id' }); return !error; },
  addFeeCategory: async (sid, name, desc) => { const { error } = await supabase.from('fee_categories').insert([{ school_id: sid, category_name: name, description: desc }]); if (!error) get().fetchFeeCategories(sid); return !error; },
  addFeeType: async (sid, d) => { const { error } = await supabase.from('fee_types').insert([{ ...d, school_id: sid }]); if (!error) get().fetchFeeTypes(sid); return !error; },
  addScholarship: async (sid, d) => { const { error } = await supabase.from('scholarships').insert([{ ...d, school_id: sid }]); if (!error) get().fetchScholarships(sid); return !error; },
  generateInstallments: async (sid, d) => { return true; },
  subscribe: (sid, stid) => { 
    const ch = supabase.channel(`fees_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fees', filter: `school_id=eq.${sid}` }, () => {
        get().fetchFees(sid);
        if (stid) get().fetchStudentFeeDetails(sid, stid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fee_installments', filter: `school_id=eq.${sid}` }, () => {
        get().fetchAllInstallments(sid);
        if (stid) get().fetchStudentFeeDetails(sid, stid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'previous_dues', filter: `school_id=eq.${sid}` }, () => {
        if (stid) get().fetchStudentFeeDetails(sid, stid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_fee_structures', filter: `school_id=eq.${sid}` }, () => {
        if (stid) get().fetchStudentFeeDetails(sid, stid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fee_types', filter: `school_id=eq.${sid}` }, () => {
        get().fetchFeeTypes(sid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fee_payment_approvals', filter: `school_id=eq.${sid}` }, () => {
        get().fetchPendingPayments(sid);
      })
      .subscribe(); 
    return () => supabase.removeChannel(ch) 
  }}))

export const useLibraryStore = create<any>((set, get) => ({
  books: [], transactions: [], isLoading: false,
  fetchBooks: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('books').select('*').eq('school_id', sid); set({ books: data || [], isLoading: false }); },
  fetchTransactions: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('library_transactions').select(`*, book_copies:book_copy_id (book_id, books:book_id (title)), students:student_id (full_name), profiles:teacher_id (full_name)`).eq('school_id', sid); set({ transactions: (data || []).map((t: any) => ({ ...t, book_id: t.book_copies?.book_id, book_title: t.book_copies?.books?.title, student_name: t.students?.full_name, teacher_name: t.profiles?.full_name })), isLoading: false }); },
  addBook: async (d) => {
    const { data: book, error } = await supabase.from('books').insert([d]).select().single();
    if (error) return false;
    
    // Auto-create physical copies
    const copies = Array.from({ length: d.total_copies }).map((_, i) => ({
      school_id: d.school_id,
      book_id: book.id,
      barcode: `${book.isbn || 'BOOK'}-${Date.now()}-${i}`,
      status: 'Available',
      condition: 'New'
    }));
    
    await supabase.from('book_copies').insert(copies);
    return true;
  },
  updateBookStock: async (sid, bid, newTotal) => {
    const { data: book } = await supabase.from('books').select('total_copies, available_copies, isbn').eq('id', bid).single();
    if (!book) return false;

    const diff = newTotal - book.total_copies;
    const newAvailable = book.available_copies + diff;

    if (newAvailable < 0) {
      toast.error("Cannot reduce stock below currently issued copies.");
      return false;
    }

    const { error } = await supabase.from('books').update({ 
      total_copies: newTotal, 
      available_copies: newAvailable 
    }).eq('id', bid);

    if (error) return false;

    if (diff > 0) {
      // Add new physical copies
      const copies = Array.from({ length: diff }).map((_, i) => ({
        school_id: sid,
        book_id: bid,
        barcode: `${book.isbn || 'BOOK'}-${Date.now()}-${i}`,
        status: 'Available',
        condition: 'New'
      }));
      await supabase.from('book_copies').insert(copies);
    } else if (diff < 0) {
      // Remove available physical copies (simple approach: remove 'Available' ones)
      const { data: toRemove } = await supabase
        .from('book_copies')
        .select('id')
        .eq('book_id', bid)
        .eq('status', 'Available')
        .limit(Math.abs(diff));
      
      if (toRemove && toRemove.length > 0) {
        await supabase.from('book_copies').delete().in('id', toRemove.map(r => r.id));
      }
    }

    get().fetchBooks(sid);
    return true;
  },
  issueBook: async (sid, d) => {
    try {
      let copyId = d.book_copy_id;
      const { book_id, ...cleanData } = d;
      
      // 1. Auto-assign an available copy if needed
      if (!copyId || copyId === 'auto-assign') {
        const { data: copy, error: copyError } = await supabase
          .from('book_copies')
          .select('id')
          .eq('book_id', book_id)
          .eq('status', 'Available')
          .limit(1)
          .maybeSingle();
        
        if (copyError) {
          console.error("Error finding book copy:", copyError);
          return false;
        }

        if (!copy) {
          // SELF-HEALING: If no copies exist in the table, but the book record says they exist, create one.
          const { data: bookRec } = await supabase.from('books').select('available_copies, school_id, isbn').eq('id', book_id).single();
          
          if (bookRec && bookRec.available_copies > 0) {
            const { data: newCopy, error: createError } = await supabase.from('book_copies').insert([{
              school_id: bookRec.school_id,
              book_id: book_id,
              barcode: `${bookRec.isbn || 'AUTO'}-${Date.now()}`,
              status: 'Available',
              condition: 'Good'
            }]).select().single();
            
            if (createError || !newCopy) {
              toast.error("Failed to initialize physical copy. Please contact admin.");
              return false;
            }
            copyId = newCopy.id;
          } else {
            toast.error("No available physical copies found for this book.");
            return false;
          }
        } else {
          copyId = copy.id;
        }
      }

      // 2. Prepare transaction payload (Ensure due_date is valid)
      const finalPayload = {
        ...cleanData,
        book_copy_id: copyId,
        school_id: sid,
        due_date: d.due_date || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      };

      // 3. Insert transaction
      const { error: txnError } = await supabase.from('library_transactions').insert([finalPayload]);
      
      if (txnError) {
        console.error("Transaction Insert Error:", txnError.message, txnError.details);
        toast.error(`Database Error: ${txnError.message}`);
        return false;
      }

      // 4. Update copy status and decrement available count
      const [updateCopy, updateCount] = await Promise.all([
        supabase.from('book_copies').update({ status: 'Issued' }).eq('id', copyId),
        supabase.rpc('decrement_book_count', { bid: book_id })
      ]);
      
      if (updateCopy.error) console.error("Copy Update Error:", updateCopy.error);
      if (updateCount.error) console.error("RPC Error (decrement):", updateCount.error);

      get().fetchBooks(sid);
      get().fetchTransactions(sid);
      return true;
    } catch (err) {
      console.error("Critical Issue Book Error:", err);
      return false;
    }
  },
  returnBook: async (sid, tid, cid, bid, f) => {
    try {
      // 1. Mark transaction as returned
      const { error: txnError } = await supabase
        .from('library_transactions')
        .update({ 
          return_date: new Date().toISOString(), 
          status: 'Returned', 
          fine_amount: f 
        })
        .eq('id', tid);
      
      if (txnError) throw txnError;

      // 2. Mark physical copy as available
      await supabase.from('book_copies').update({ status: 'Available' }).eq('id', cid);

      // 3. Increment available copies in catalog
      // Try RPC first, then fallback to direct update
      const { error: rpcError } = await supabase.rpc('increment_book_count', { bid });
      
      if (rpcError) {
        console.warn("RPC increment failed, trying direct update:", rpcError);
        const { data: book } = await supabase.from('books').select('available_copies, total_copies').eq('id', bid).single();
        if (book) {
          const newCount = Math.min(book.total_copies, (book.available_copies || 0) + 1);
          await supabase.from('books').update({ available_copies: newCount }).eq('id', bid);
        }
      }
      
      get().fetchBooks(sid);
      get().fetchTransactions(sid);
      return true;
    } catch (err) {
      console.error("Return Book Error:", err);
      toast.error("Failed to process return");
      return false;
    }
  },
  subscribe: (sid) => { const ch = supabase.channel(`lib_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'books', filter: `school_id=eq.${sid}` }, () => get().fetchBooks(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useTransportStore = create<any>((set, get) => ({
  routes: [], vehicles: [], drivers: [], assignments: [], trips: [], gpsLogs: {}, busLocations: {}, myAssignment: null, myTrips: [], myChildBusLocation: null, isLoading: false,
  fetchRoutes: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('transport_routes').select('*').eq('school_id', sid); set({ routes: data || [], isLoading: false }); },
  fetchVehicles: async (sid) => { const { data } = await supabase.from('transport_vehicles').select('*').eq('school_id', sid); set({ vehicles: data || [] }); },
  fetchDrivers: async (sid) => { 
    set({ isLoading: true });
    const { data } = await supabase.from('transport_drivers').select('*, profiles:staff_id (full_name, phone)').eq('school_id', sid); 
    set({ drivers: (data || []).map((d: any) => ({ ...d, full_name: d.profiles?.full_name, phone: d.profiles?.phone })), isLoading: false }); 
  },
  fetchAssignments: async (sid) => { const { data } = await supabase.from('transport_assignments').select(`*, transport_vehicles:vehicle_id (vehicle_no), transport_routes:route_id (route_name)`).eq('school_id', sid); set({ assignments: (data || []).map((a: any) => ({ ...a, vehicle_no: a.transport_vehicles?.vehicle_no, route_name: a.transport_routes?.route_name })) }); },
  fetchTrips: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('transport_trips').select(`*, transport_routes:route_id (route_name), transport_vehicles:vehicle_id (vehicle_no), transport_drivers:driver_id (profiles:staff_id (full_name))`).eq('school_id', sid); set({ trips: data || [], isLoading: false }); },
  fetchMyTrips: async (sid, uid) => {
    // 1. Get driver_id
    const { data: driver } = await supabase.from('transport_drivers').select('id').eq('staff_id', uid).maybeSingle()
    if (!driver) return []
    // 2. Get today's trips
    const { data } = await supabase.from('transport_trips').select(`*, transport_routes:route_id (*), transport_vehicles:vehicle_id (*)`).eq('driver_id', driver.id).order('scheduled_start', { ascending: true })
    set({ myTrips: data || [] })
    return data || []
  },
  updateTripStatus: async (sid, tid, status) => {
    const { error } = await supabase.from('transport_trips').update({ status }).eq('id', tid)
    if (!error) get().fetchTrips(sid)
    return !error
  },
  addTrip: async (sid, d) => {
    const { error } = await supabase.from('transport_trips').insert([{ ...d, school_id: sid }])
    if (!error) get().fetchTrips(sid)
    return !error
  },
  fetchMyAssignment: async (sid, uid) => {
    // 1. Get driver_id for the user
    const { data: driver } = await supabase.from('transport_drivers').select('id').eq('staff_id', uid).maybeSingle()
    if (!driver) return null
    // 2. Get assignment
    const { data: assign } = await supabase.from('transport_assignments').select(`*, transport_vehicles:vehicle_id (*), transport_routes:route_id (*)`).eq('driver_id', driver.id).maybeSingle()
    if (assign) {
      set({ myAssignment: { ...assign, vehicle: assign.transport_vehicles, route: assign.transport_routes } })
      return assign
    }
    return null
  },
  fetchMyChildBusLocation: async (sid, stid) => {
    // 1. Get student's route
    const { data: st } = await supabase.from('student_transport').select('route_id').eq('student_id', stid).maybeSingle()
    if (!st) return null
    // 2. Get vehicle assigned to that route
    const { data: assign } = await supabase.from('transport_assignments').select('vehicle_id').eq('route_id', st.route_id).maybeSingle()
    if (!assign) return null
    // 3. Get location
    const { data: loc } = await supabase.from('bus_locations').select('*').eq('vehicle_id', assign.vehicle_id).maybeSingle()
    if (loc) {
      set({ myChildBusLocation: loc })
      return loc
    }
    return null
  },
  fetchBusLocations: async (sid) => {
    const { data } = await supabase.from('bus_locations').select('*').eq('school_id', sid)
    if (data) {
      const locs: any = {}
      data.forEach(l => locs[l.vehicle_id] = l)
      set({ busLocations: locs })
    }
  },
  updateBusLocation: async (sid, vid, lat, lng, speed) => {
    const { error } = await supabase.from('bus_locations').upsert({ school_id: sid, vehicle_id: vid, latitude: lat, longitude: lng, speed, last_updated: new Date().toISOString() }, { onConflict: 'vehicle_id' })
    if (!error) await supabase.from('bus_location_history').insert([{ school_id: sid, vehicle_id: vid, latitude: lat, longitude: lng }])
    return !error
  },
  addRoute: async (sid, d) => { const { error } = await supabase.from('transport_routes').insert([{ ...d, school_id: sid }]); if (!error) get().fetchRoutes(sid); return !error; },
  addVehicle: async (sid, d) => { const { error } = await supabase.from('transport_vehicles').insert([{ ...d, school_id: sid }]); if (!error) get().fetchVehicles(sid); return !error; },
  assignTransport: async (sid, d) => { const { error } = await supabase.from('transport_assignments').upsert([{ ...d, school_id: sid }], { onConflict: 'vehicle_id' }); if (!error) get().fetchAssignments(sid); return !error; },
  subscribe: (sid) => {
    const ch = supabase.channel(`trans_ultra_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bus_locations', filter: `school_id=eq.${sid}` }, (p) => {
        const nl = p.new as any
        set(s => ({ busLocations: { ...s.busLocations, [nl.vehicle_id]: nl } }))
      })
      .subscribe();
    return () => supabase.removeChannel(ch)
  },
  subscribeToBus: (vid) => {
    const ch = supabase.channel(`bus_live_${vid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bus_locations', filter: `vehicle_id=eq.${vid}` }, (p) => {
        set({ myChildBusLocation: p.new })
      })
      .subscribe();
    return () => supabase.removeChannel(ch)
  }
}))

export const useLabStore = create<any>((set, get) => ({
  labs: [], inventory: [], schedules: [], isLoading: false,
  fetchLabs: async (sid) => { 
    set({ isLoading: true }); 
    const { data } = await supabase.from('labs').select('*, profiles:teacher_id(full_name)').eq('school_id', sid); 
    set({ labs: (data || []).map((l:any) => ({ ...l, teacher_name: l.profiles?.full_name })), isLoading: false }); 
  },
  fetchInventory: async (sid, lid) => { let q = supabase.from('lab_inventory').select('*').eq('school_id', sid); if (lid) q = q.eq('lab_id', lid); const { data } = await q; set({ inventory: data || [] }); },
  fetchSchedules: async (sid, lid) => { set({ isLoading: true }); let q = supabase.from('lab_schedules').select(`*, labs:lab_id (lab_name), classes:class_id (name, section), profiles:teacher_id (full_name)`).eq('school_id', sid); if (lid) q = q.eq('lab_id', lid); const { data, error } = await q.order('schedule_date', { ascending: false }); set({ schedules: (data || []).map((s:any) => ({ ...s, lab_name: s.labs?.lab_name, class_name: `${s.classes?.name}-${s.classes?.section}`, teacher_name: s.profiles?.full_name })), isLoading: false }); },
  addLab: async (sid, d) => { const { error } = await supabase.from('labs').insert([{ ...d, school_id: sid }]); if (!error) get().fetchLabs(sid); return !error; },
  updateLab: async (sid, id, d) => { const { error } = await supabase.from('labs').update(d).eq('id', id); if (!error) get().fetchLabs(sid); return !error; },
  deleteLab: async (sid, id) => { const { error } = await supabase.from('labs').delete().eq('id', id); if (!error) get().fetchLabs(sid); return !error; },
  addItem: async (sid, d) => { const { error } = await supabase.from('lab_inventory').insert([{ ...d, school_id: sid }]); if (!error) get().fetchInventory(sid, d.lab_id); return !error; },
  addSchedule: async (sid, d) => { const { error } = await supabase.from('lab_schedules').insert([{ ...d, school_id: sid }]); if (!error) get().fetchSchedules(sid, d.lab_id); return !error; },
  subscribe: (sid) => { const ch = supabase.channel(`lab_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'lab_inventory', filter: `school_id=eq.${sid}` }, () => get().fetchInventory(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useHostelStore = create<any>((set, get) => ({
  hostels: [], rooms: [], enrollments: [], attendance: [], wardens: [], wardenDetails: null, isLoading: false,
  fetchHostels: async (sid, hid) => { set({ isLoading: true }); let q = supabase.from('hostels').select('*').eq('school_id', sid); if (hid) q = q.eq('id', hid); const { data } = await q; set({ hostels: data || [], isLoading: false }); },  fetchWardens: async (sid) => { const { data } = await supabase.from('profiles').select('id, full_name, phone').eq('school_id', sid).eq('role', 'warden'); set({ wardens: data || [] }); },
  fetchWardenDetails: async (sid, wid) => { if (!wid) return; const { data } = await supabase.from('profiles').select('full_name, phone').eq('school_id', sid).eq('id', wid).maybeSingle(); set({ wardenDetails: data }); },
  fetchRooms: async (sid, hid) => { let q = supabase.from('hostel_rooms').select('*').eq('school_id', sid); if (hid) q = q.eq('hostel_id', hid); const { data } = await q; set({ rooms: data || [] }); },
  fetchEnrollments: async (sid, hid) => { set({ isLoading: true }); let q = supabase.from('hostel_enrollment').select(`*, students:student_id (full_name), hostels:hostel_id (hostel_name), hostel_rooms:room_id (room_no)`).eq('school_id', sid); if (hid) q = q.eq('hostel_id', hid); const { data, error } = await q; if (!error && data) set({ enrollments: data.map((e:any) => ({ ...e, student_name: e.students?.full_name, hostel_name: e.hostels?.hostel_name, room_no: e.hostel_rooms?.room_no })), isLoading: false }); else set({ isLoading: false }); },
  fetchAttendance: async (sid, hid, d) => { if (!hid) return; const { data } = await supabase.from('hostel_attendance').select('*').eq('school_id', sid).eq('hostel_id', hid).eq('date', d); set({ attendance: data || [] }); },
  addHostel: async (sid, d) => { 
    const { data: h, error } = await supabase.from('hostels').insert([{ ...d, school_id: sid }]).select().single(); 
    if (error) { toast.error(error.message); return false; }
    
    if (d.warden_id && h) {
      await supabase.from('functional_assignments').insert([{
        school_id: sid,
        teacher_id: d.warden_id,
        role_type: 'warden',
        target_id: h.id
      }]);
    }
    
    get().fetchHostels(sid); return true; 
  },
  updateHostel: async (sid, id, d) => {
    const { error } = await supabase.from('hostels').update(d).eq('id', id);
    if (error) { toast.error(error.message); return false; }

    if (d.warden_id) {
      // Remove old warden assignment for this hostel
      await supabase.from('functional_assignments').delete().eq('target_id', id).eq('role_type', 'warden');
      // Add new assignment
      await supabase.from('functional_assignments').insert([{
        school_id: sid,
        teacher_id: d.warden_id,
        role_type: 'warden',
        target_id: id
      }]);
    }

    get().fetchHostels(sid); return true;
  },
  addRoom: async (sid, d) => { 
    const { error } = await supabase.from('hostel_rooms').insert([{ ...d, school_id: sid }]); 
    if (!error) get().fetchRooms(sid, d.hostel_id);
    return !error; 
  },
  enrollStudent: async (sid, d) => { 
    const { error } = await supabase.from('hostel_enrollment').insert([{ ...d, school_id: sid }]); 
    if (!error) get().fetchEnrollments(sid, d.hostel_id); 
    return !error; 
  },
  markAttendance: async (sid, d) => { const { error } = await supabase.from('hostel_attendance').upsert([{ ...d, school_id: sid }], { onConflict: 'student_id,date' }); return !error; },
  subscribe: (sid, hid) => {
    const ch = supabase.channel(`hostel_${sid}_${hid || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hostel_rooms', filter: `school_id=eq.${sid}` }, () => get().fetchRooms(sid, hid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hostel_enrollment', filter: `school_id=eq.${sid}` }, () => get().fetchEnrollments(sid, hid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hostel_attendance', filter: `school_id=eq.${sid}` }, () => {
        // Attendance depends on a date, so we might need to refresh whatever date is current in the UI or let the UI handle it.
        // For now, let's assume we refresh if we have a way to know the date.
      })
      .subscribe(); 
    return () => supabase.removeChannel(ch) 
  }
}))

export const useInventoryStore = create<any>((set, get) => ({
  items: [], categories: [], vendors: [], isLoading: false,
  fetchItems: async (sid, cid) => { set({ isLoading: true }); let q = supabase.from('inventory_items').select('*').eq('school_id', sid); if (cid && cid !== 'all') q = q.eq('category_id', cid); const { data } = await q; set({ items: data || [], isLoading: false }); },
  fetchCategories: async (sid) => { const { data } = await supabase.from('inventory_categories').select('*').eq('school_id', sid); set({ categories: data || [] }); },
  addItem: async (sid, d) => { const { error } = await supabase.from('inventory_items').insert([{ ...d, school_id: sid }]); if (!error) get().fetchItems(sid); return !error; },
  subscribe: (sid) => { const ch = supabase.channel(`inv_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_items', filter: `school_id=eq.${sid}` }, () => get().fetchItems(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

// --- Communication Store ---
export const useCommunicationStore = create<any>((set, get) => ({
  notices: [], announcements: [], logs: [], isLoading: false,
  fetchNotices: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('school_notices').select('*').eq('school_id', sid).order('created_at', { ascending: false }); set({ notices: data || [], isLoading: false }); },
  fetchAnnouncements: async (sid) => { const { data } = await supabase.from('school_announcements').select('*').eq('school_id', sid); set({ announcements: data || [] }); },
  fetchLogs: async (sid) => { const { data } = await supabase.from('notification_logs').select('*').eq('school_id', sid).order('created_at', { ascending: false }).limit(50); set({ logs: data || [] }); },
  addNotice: async (sid, d) => { 
    const { error } = await supabase.from('school_notices').insert([{ ...d, school_id: sid }]); 
    if (error) {
      console.error("Notice Board addNotice error:", error);
      toast.error("Posting Failed: " + error.message);
    }
    if (!error) get().fetchNotices(sid); 
    return !error; 
  },
  deleteNotice: async (id, sid) => { 
    const { error } = await supabase.from('school_notices').delete().eq('id', id); 
    if (error) {
      console.error("Notice Board deleteNotice error:", error);
      toast.error("Removal Failed: " + error.message);
    }
    if (!error) get().fetchNotices(sid); 
    return !error; 
  },
  addAnnouncement: async (sid, d) => { const { error } = await supabase.from('school_announcements').insert([{ ...d, school_id: sid }]); if (!error) get().fetchAnnouncements(sid); return !error; },
  sendAlert: async (sid, d) => { const { error } = await supabase.from('notification_logs').insert([{ school_id: sid, type: d.type, message: d.message, status: 'Sent' }]); if (!error) { get().fetchLogs(sid); return true; } return false; },
  subscribe: (sid) => { const ch = supabase.channel(`comm_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'school_notices', filter: `school_id=eq.${sid}` }, () => get().fetchNotices(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

// --- Stats & Performance Stores ---
export const usePerformanceStore = create<any>((set, get) => ({
  performance: { revenue_expense: [], attendance_trend: [], gender_dist: [], finance: [], attendance_stats: [], homework_stats: [], test_scores: [], fee_status: [], activity_log: [] },
  isLoading: false,
  fetchPerformance: async (sid, r, t, start, end) => {
    set({ isLoading: true });
    try {
      if (r === 'principal' || r === 'accountant') {
        const [f, s, a, st] = await Promise.all([
          supabase.from('fees').select('*').eq('school_id', sid),
          supabase.from('school_expenses').select('*').eq('school_id', sid),
          supabase.from('student_attendance').select('*').eq('school_id', sid),
          supabase.from('students').select('*').eq('school_id', sid)
        ]);
        
        // Basic mapping for gender distribution
        const gender_dist = [
          { name: 'Male', value: st.data?.filter(x => x.gender === 'Male').length || 0, fill: '#2563EB' },
          { name: 'Female', value: st.data?.filter(x => x.gender === 'Female').length || 0, fill: '#FFD600' }
        ];

        set({ 
          performance: { 
            ...get().performance, 
            gender_dist
          }, 
          isLoading: false 
        });
      } else {
        set({ isLoading: false });
      }
    } catch { set({ isLoading: false }); }
  },
  subscribe: (sid, r, t, start, end) => {
    const ch = supabase.channel(`perf_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fees', filter: `school_id=eq.${sid}` }, () => get().fetchPerformance(sid, r, t, start, end))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students', filter: `school_id=eq.${sid}` }, () => get().fetchPerformance(sid, r, t, start, end))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_attendance', filter: `school_id=eq.${sid}` }, () => get().fetchPerformance(sid, r, t, start, end))
      .subscribe();
    return () => supabase.removeChannel(ch)
  }
}))

export const useTeacherStatsStore = create<any>((set, get) => ({
  stats: { myClasses: 0, totalStudents: 0, todayAttendance: 0, pendingAssignments: 0, upcomingExams: 0 }, isLoading: false,
  fetchStats: async (sid, tid) => {
    set({ isLoading: true });
    try {
      // 1. Get classes where teacher is Class Teacher OR teaches a subject OR is assistant
      const [classTeacherRes, subjectTeacherRes, assistantRes] = await Promise.all([
        supabase.from('classes').select('id').eq('class_teacher_id', tid),
        supabase.from('timetables').select('class_id').eq('teacher_id', tid),
        supabase.from('functional_assignments').select('target_id').eq('teacher_id', tid).eq('role_type', 'assistant')
      ]);

      const classIds = Array.from(new Set([
        ...(classTeacherRes.data?.map(c => c.id) || []),
        ...(subjectTeacherRes.data?.map(t => t.class_id) || []),
        ...(assistantRes.data?.map(a => a.target_id) || [])
      ])).filter(id => !!id);

      const today = new Date().toISOString().split('T')[0];

      const [s, h, e, a] = await Promise.all([
        supabase.from('students').select('id', { count: 'exact' }).in('class_id', classIds), 
        supabase.from('homework').select('id, status').in('class_id', classIds), 
        supabase.from('academic_assessments').select('id').in('class_id', classIds).gte('date', today),
        supabase.from('student_attendance').select('status').in('class_id', classIds).eq('date', today)
      ]);

      const totalStudents = s.count || 0;
      const activeHomework = h.data?.filter(hw => hw.status?.toLowerCase() === 'active').length || 0;
      const presentCount = a.data?.filter(x => x.status?.toLowerCase() === 'present' || x.status?.toLowerCase() === 'late').length || 0;
      const attPercent = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

      set({ 
        stats: { 
          myClasses: classIds.length, 
          totalStudents, 
          todayAttendance: attPercent, 
          pendingAssignments: activeHomework, 
          upcomingExams: e.data?.length || 0 
        }, 
        isLoading: false 
      });
    } catch (err) {
      console.error("Teacher stats fetch error:", err);
      set({ isLoading: false });
    }
  },
  subscribe: (sid, tid) => {
    const ch = supabase.channel(`teacher_stats_${tid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, tid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homework', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, tid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_attendance', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, tid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_assessments', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, tid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'timetables', filter: `teacher_id=eq.${tid}` }, () => get().fetchStats(sid, tid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, tid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'functional_assignments', filter: `teacher_id=eq.${tid}` }, () => get().fetchStats(sid, tid))
      .subscribe();
    return () => supabase.removeChannel(ch);
  }
}))

export const useParentStatsStore = create<any>((set, get) => ({
  stats: { attendancePercentage: 0, lastResult: 'N/A', pendingFees: 0, totalPaid: 0, activeHomework: 0, upcomingExams: 0 }, isLoading: false,
  fetchStats: async (sid, stid) => {
    set({ isLoading: true });
    try {
      const { data: student } = await supabase
        .from('students')
        .select('id, class_id')
        .or(`id.eq.${stid},profile_id.eq.${stid}`)
        .limit(1)
        .maybeSingle();
      const studentId = student?.id || stid;
      const cid = student?.class_id;

      const [fi, feePayments, h, hs, a, e, r, ar] = await Promise.all([
        supabase.from('fee_installments').select('amount, paid_amount, late_fine, status').eq('student_id', studentId),
        supabase.from('fees').select('amount').eq('student_id', studentId),
        cid ? supabase.from('homework').select('id').eq('school_id', sid).eq('class_id', cid).eq('status', 'Active') : Promise.resolve({ data: [] }),
        supabase.from('homework_submissions').select('homework_id, status').eq('student_id', studentId),
        supabase.from('student_attendance').select('status').eq('student_id', studentId),
        cid ? supabase.from('academic_assessments').select('id', { count: 'exact' }).eq('school_id', sid).eq('class_id', cid).eq('is_published', true).eq('results_published', false) : Promise.resolve({ count: 0 }),
        supabase.from('consolidated_results').select('percentage, gpa, cgpa').eq('student_id', studentId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('assessment_results').select('marks_obtained, grade, assessment:assessment_id(max_marks, date)').eq('student_id', studentId).order('created_at', { ascending: false }).limit(1).maybeSingle()
      ]);

      const pendingFees = fi.data?.reduce((acc, curr) => {
        if (curr.status === 'Paid') return acc;
        return acc + Math.max(0, Number(curr.amount) + Number(curr.late_fine || 0) - Number(curr.paid_amount || 0));
      }, 0) || 0;
      const totalPaidFromInstallments = fi.data?.reduce((acc, curr) => acc + Number(curr.paid_amount || 0), 0) || 0;
      const totalPaidFromFees = feePayments.data?.reduce((acc, curr) => acc + Number(curr.amount || 0), 0) || 0;
      const totalPaid = Math.max(totalPaidFromInstallments, totalPaidFromFees);
      const submittedHomework = new Set((hs.data || []).filter((s: any) => s.status === 'Checked' || s.status === 'Submitted').map((s: any) => s.homework_id));
      const activeHomework = (h.data || []).filter((hw: any) => !submittedHomework.has(hw.id)).length;
      const latestAssessment = ar.data;
      // Safely extract assessment.max_marks (could be object or array)
      const assoc = latestAssessment?.assessment;
      let assessmentObj: { max_marks: any; date: any } | null = null;
      if (Array.isArray(assoc)) {
        assessmentObj = assoc[0];
      } else if (assoc && typeof assoc === "object") {
        assessmentObj = assoc;
      }
      const rawMax = assessmentObj?.max_marks ?? 0;
      const parsedMax = Number(rawMax);
      const latestAssessmentMax = Number.isFinite(parsedMax) ? parsedMax : 0;

      const latestAssessmentPct = latestAssessmentMax > 0 ? Math.round((Number(latestAssessment?.marks_obtained || 0) / latestAssessmentMax) * 100) : null;
      const lastResult = r.data
        ? (r.data.percentage ? `${r.data.percentage}%` : (r.data.gpa || r.data.cgpa || 'N/A'))
        : latestAssessment
          ? (latestAssessment.grade || (latestAssessmentPct !== null ? `${latestAssessmentPct}%` : 'N/A'))
          : 'N/A';

      set({
        stats: {
          attendancePercentage: a.data?.length ? Math.round((a.data.filter(x => x.status?.toLowerCase() === 'present' || x.status?.toLowerCase() === 'late').length / a.data.length) * 100) : 0,
          lastResult,
          pendingFees,
          totalPaid,
          activeHomework,
          upcomingExams: e.count || 0
        },
        isLoading: false
      });
    } catch (error) {
      console.error('Error fetching parent stats:', error);
      set({ isLoading: false });
    }
  },
  subscribe: (sid, stid) => {
    const ch = supabase.channel(`parent_stats_${stid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_attendance', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homework', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homework_submissions', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fees', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fee_installments', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'previous_dues', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_fee_structures', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_assessments', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assessment_results', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'consolidated_results', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid, stid))
      .subscribe();
    return () => supabase.removeChannel(ch);
  }
}))
export const useAccountantStatsStore = create<any>((set, get) => ({
  stats: { totalCollection: 0, pendingAmount: 0, todayCollection: 0 },
  isLoading: false,
  fetchStats: async (sid) => {
    set({ isLoading: true });
    try {
      const now = new Date();
      const [feesRes, installmentsRes] = await Promise.all([
        (async () => {
          const primary = await supabase.from('fees').select('amount, created_at, status').eq('school_id', sid);
          if (!primary.error) return primary;
          return supabase.from('fees').select('amount, created_at').eq('school_id', sid);
        })(),
        (async () => {
          const primary = await supabase.from('fee_installments').select('amount, paid_amount, status').eq('school_id', sid);
          if (!primary.error) return primary;
          return supabase.from('fee_installments').select('amount, status').eq('school_id', sid);
        })()
      ]);

      if (feesRes.error) throw feesRes.error;
      if (installmentsRes.error) throw installmentsRes.error;

      const fees = (feesRes.data || []).filter((fee: any) => !fee.status || (fee.status !== 'cancelled' && fee.status !== 'pending'));
      const installments = installmentsRes.data || [];

      const totalCollection = fees.reduce((a, b) => a + Number(b.amount), 0);
      const todayCollection = fees
        .filter(x => new Date(x.created_at).toDateString() === now.toDateString())
        .reduce((a, b) => a + Number(b.amount), 0);

      // Pending Amount: Total due - Total paid
      const pendingAmount = installments
        .filter(i => i.status !== 'Paid')
        .reduce((a, b) => a + Math.max(0, Number(b.amount || 0) - Number((b as any).paid_amount || 0)), 0);

      set({ 
        stats: { 
          totalCollection, 
          pendingAmount, 
          todayCollection
        },
        isLoading: false
      });
    } catch (err: any) {
      const message = err?.message || err?.details || err?.hint || "Unable to load accountant statistics";
      console.warn("Accountant stats fetch warning:", message);
      set({ isLoading: false });
    }
  },
  subscribe: (sid) => {
    const ch = supabase.channel(`acc_stats_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fees', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fee_installments', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid))
      .subscribe();
    return () => supabase.removeChannel(ch);
  }
}))

export const useStatsStore = create<any>((set, get) => ({
  stats: { totalStudents: 0, totalTeachers: 0, totalFees: 0, totalPending: 0, avgAttendance: 0 }, isLoading: false,
  fetchStats: async (sid) => {
    set({ isLoading: true });

    const today = new Date().toISOString().split('T')[0];

    const [s, studentRows, t, f, todayAttendance, latestAttendanceDay] = await Promise.all([
      supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', sid),
      supabase.from('students').select('id').eq('school_id', sid),
      supabase.from('profiles').select('id', { count: 'exact' }).eq('school_id', sid).eq('role', 'teacher'),
      supabase.from('fees').select('amount').eq('school_id', sid),
      supabase.from('student_attendance').select('status').eq('school_id', sid).eq('date', today),
      supabase.from('student_attendance').select('date').eq('school_id', sid).order('date', { ascending: false }).limit(1)
    ]);

    if (s.error) console.error('Fetch student count error:', s.error.message);
    if (studentRows.error) console.error('Fetch student rows error:', studentRows.error.message);

    const totalStudents = s.count ?? studentRows.data?.length ?? 0;
    let attendanceRows = todayAttendance.data || [];

    if (attendanceRows.length === 0 && latestAttendanceDay.data?.[0]?.date) {
      const { data } = await supabase
        .from('student_attendance')
        .select('status')
        .eq('school_id', sid)
        .eq('date', latestAttendanceDay.data[0].date);
      attendanceRows = data || [];
    }

    const markedCount = attendanceRows.length;
    const presentCount = attendanceRows.filter((x: any) => {
      const status = String(x.status || '').toLowerCase();
      return status === 'present' || status === 'late';
    }).length;
    const avgAttendance = markedCount > 0 ? Math.round((presentCount / markedCount) * 100) : 0;

    set({ 
      stats: { 
        totalStudents, 
        totalTeachers: t.count || 0, 
        totalFees: f.data?.reduce((a, b) => a + Number(b.amount), 0) || 0, 
        totalPending: 0, 
        avgAttendance 
      }, 
      isLoading: false 
    });
  },  subscribe: (sid) => { 
    const ch = supabase.channel(`stats_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_attendance', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fees', filter: `school_id=eq.${sid}` }, () => get().fetchStats(sid))
      .subscribe(); 
    return () => supabase.removeChannel(ch) 
  }
}))

// --- Base Academic Stores ---
export const useStaffAttendanceStore = create<any>((set, get) => ({
  attendance: [], todayRecords: [], staffWeekHistory: [], isLoading: false,

  getIndiaDateTime: () => {
    const now = new Date();
    const timeParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const getPart = (type: string) => timeParts.find((part) => part.type === type)?.value || '00';
    return {
      date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now),
      time: `${getPart('hour')}:${getPart('minute')}:${getPart('second')}`,
    };
  },

  isAfterCutoff: (time: string, cutoff: string) => {
    const toMinutes = (value: string) => {
      const [hours = '0', minutes = '0'] = value.split(':');
      return (Number(hours) * 60) + Number(minutes);
    };
    return toMinutes(time) > toMinutes(cutoff || '08:00:00');
  },

  fetchStaffAttendanceViaApi: async (sid: string, params: Record<string, string | undefined> = {}) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error("Please login again");

    const searchParams = new URLSearchParams({ school_id: sid });
    Object.entries(params).forEach(([key, value]) => {
      if (value) searchParams.set(key, value);
    });

    const response = await fetch(`/api/staff/attendance?${searchParams.toString()}`, {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(result?.error || "Failed to fetch attendance");
    }

    return result.records || [];
  },

  fetchAttendance: async (sid: string, staffId?: string, month?: string) => {
    set({ isLoading: true });
    try {
      const data = await get().fetchStaffAttendanceViaApi(sid, { staff_id: staffId, month });
      set({ attendance: data || [], isLoading: false });
    } catch (error: any) {
      console.error("Staff attendance fetch error:", error?.message || error);
      toast.error(error?.message || "Failed to fetch staff attendance");
      set({ isLoading: false });
    }
  },

  fetchTodayStaffAttendance: async (sid: string) => {
    try {
      const data = await get().fetchStaffAttendanceViaApi(sid, { mode: 'today' });
      set({ todayRecords: data || [] });
    } catch (error) {
      console.error("Today staff attendance fetch error:", error);
      set({ todayRecords: [] });
    }
  },

  fetchStaffWeekHistory: async (sid: string) => {
    try {
      const data = await get().fetchStaffAttendanceViaApi(sid, { mode: 'week' });
      set({ staffWeekHistory: data || [] });
    } catch (error) {
      console.error("Staff week history fetch error:", error);
      set({ staffWeekHistory: [] });
    }
  },

  saveStaffCheckInRecord: async (sid: string, staffId: string, date: string, checkInTime: string, isLate: boolean) => {
    const status = isLate ? 'late' : 'present';
    const basePayload = { school_id: sid, staff_id: staffId, date, status };
    const payloads = [
      { ...basePayload, check_in_time: checkInTime, late_time: isLate ? checkInTime : null, method: 'OTP' },
      { ...basePayload, check_in_time: checkInTime, late_time: isLate ? checkInTime : null },
      { ...basePayload, check_in_time: checkInTime },
      basePayload,
    ];
    let lastError: any = null;

    for (const payload of payloads) {
      const { data, error } = await supabase
        .from('staff_attendance')
        .upsert([payload], { onConflict: 'staff_id,date' })
        .select('*')
        .maybeSingle();

      if (!error && data) return data;

      lastError = error || new Error("No row returned after upsert");
      const message = String(error?.message || "");
      const canFallback = error?.code === "PGRST204" || message.includes("column") || message.includes("schema cache");
      if (!canFallback) break;
    }

    throw lastError || new Error("Record was not saved");
  },

  saveStaffAttendanceViaApi: async (action: 'check_in' | 'check_out', sid: string, staffId: string, staffLateTime?: string, otpCode?: string) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error("Please login again");

    const response = await fetch('/api/staff/attendance', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action,
        school_id: sid,
        staff_id: staffId,
        staff_late_time: staffLateTime,
        otp_code: otpCode,
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result?.record) {
      throw new Error(result?.error || "Record was not saved");
    }

    return result.record;
  },

  markCheckIn: async (sid: string, staffId: string, otpCode?: string) => {
    const { user } = useAuthStore.getState();
    const staffLateTime = user?.staffLateTime || '08:00:00';

    let data: any = null;
    try {
      data = await get().saveStaffAttendanceViaApi('check_in', sid, staffId, staffLateTime, otpCode);
    } catch (error: any) {
      const message = error?.message || "record was not saved";
      console.error("Staff check-in save error:", message);
      toast.error(`Check-In Failed: ${message}`);
      return false;
    }

    set((state: any) => {
      const nextAttendance = [
        data,
        ...(state.attendance || []).filter((record: any) => !(record.staff_id === staffId && record.date === data.date)),
      ];
      return { attendance: nextAttendance };
    });
    if (data.date) await get().fetchAttendance(sid, staffId, data.date.slice(0, 7));
    await get().fetchTodayStaffAttendance(sid);
    return true;
  },

  markCheckOut: async (sid: string, staffId: string, otpCode?: string) => {
    let data: any = null;
    try {
      data = await get().saveStaffAttendanceViaApi('check_out', sid, staffId, undefined, otpCode);
    } catch (error: any) {
      const message = error?.message || "record was not saved";
      console.error("Staff check-out save error:", message);
      toast.error(`Check-Out Failed: ${message}`);
      return false;
    }

    set((state: any) => {
      const nextAttendance = [
        data,
        ...(state.attendance || []).filter((record: any) => !(record.staff_id === staffId && record.date === data.date)),
      ];
      return { attendance: nextAttendance };
    });
    if (data.date) await get().fetchAttendance(sid, staffId, data.date.slice(0, 7));
    await get().fetchTodayStaffAttendance(sid);
    return true;
  },

  // Check-in: auto-marks late if after the staff late cutoff time
  checkInStaff: async (sid: string, staffId: string, staffLateTime: string) => {
    const { date: today, time: checkInTime } = get().getIndiaDateTime();
    const isLate = get().isAfterCutoff(checkInTime, staffLateTime);

    let data: any = null;
    let error: any = null;
    try {
      data = await get().saveStaffCheckInRecord(sid, staffId, today, checkInTime, isLate);
    } catch (err: any) {
      error = err;
    }

    if (!error && data) {
      await get().fetchTodayStaffAttendance(sid);
      await get().fetchAttendance(sid, undefined, today.slice(0, 7));
    }
    return { success: !error && !!data, status: isLate ? 'late' : 'present' };
  },

  // Principal grants leave to absent staff
  grantLeave: async (sid: string, staffId: string, reason: string, date?: string) => {
    const today = date || get().getIndiaDateTime().date;
    const { error } = await supabase.from('staff_attendance').upsert([{
      school_id: sid,
      staff_id: staffId,
      date: today,
      status: 'Leave',
      leave_reason: reason,
    }], { onConflict: 'staff_id,date' });
    if (!error) await get().fetchTodayStaffAttendance(sid);
    return !error;
  },

  subscribe: (sid: string, staffId?: string, month?: string) => {
    const scope = `${staffId || 'all'}_${month || 'all'}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const ch = supabase.channel(`staff_att_${sid}_${scope}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_attendance', filter: `school_id=eq.${sid}` }, () => {
        void get().fetchAttendance(sid, staffId, month);
        void get().fetchTodayStaffAttendance(sid);
        void get().fetchStaffWeekHistory(sid);
      }).subscribe();
    return () => supabase.removeChannel(ch);
  }
}))


export const useAttendanceStore = create<any>((set, get) => ({
  dailyRecords: [], weekHistory: [], isLoading: false,
  fetchDailyAttendance: async (sid, cid, date) => { set({ isLoading: true }); const { data } = await supabase.from('student_attendance').select('*').eq('school_id', sid).eq('class_id', cid).eq('date', date); set({ dailyRecords: data || [], isLoading: false }); },
  fetchWeekHistory: async (sid) => {
    const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const fromDate = sevenDaysAgo.toISOString().split('T')[0];
    const { data } = await supabase.from('student_attendance').select('date, status, class_id, student_id').eq('school_id', sid).gte('date', fromDate).order('date', { ascending: false });
    set({ weekHistory: data || [] });
  },
  markDailyAttendance: async (sid, recs) => {
    try {
      const { data: session } = await supabase.from('academic_sessions').select('id').eq('school_id', sid).eq('is_active', true).maybeSingle();
      if (!session) throw new Error("No active academic session found. Please create one first.");

      const { error } = await supabase.from('student_attendance').upsert(
        recs.map((r: any) => ({
          ...r,
          school_id: sid,
          session_id: session.id,
          status: r.status?.toLowerCase(),
          late_time: r.status?.toLowerCase() === 'late' ? r.late_time : null,
          leave_reason: r.status?.toLowerCase() === 'leave' ? r.leave_reason : null,
        })),
        { onConflict: 'student_id,date' }
      );
      if (error) throw new Error(`Database Error: ${error.message} (Code: ${error.code})`);
      return true;
    } catch (err) {      console.error("Attendance Save Error:", err instanceof Error ? err.message : JSON.stringify(err));
      toast.error(err instanceof Error ? err.message : "Failed to save attendance");
      return false;
    }
  },
  subscribe: (sid, cid, date) => { 
   const ch = supabase.channel(`att_${sid}`)
     .on('postgres_changes', { 
       event: '*', 
       schema: 'public', 
       table: 'student_attendance', 
       filter: `school_id=eq.${sid}` 
     }, () => { 
       if (date && cid) get().fetchDailyAttendance(sid, cid, date); 
       get().fetchWeekHistory(sid); 
     }).subscribe(); 
   return () => supabase.removeChannel(ch) 
  }}))


export const useResultStore = create<any>((set, get) => ({
  results: [], testMarks: [], gradingSystems: [], isLoading: false,
  fetchResults: async (sid, cid, ssid) => { set({ isLoading: true }); const { data } = await supabase.from('consolidated_results').select(`*, students:student_id (full_name)`).eq('school_id', sid).eq('class_id', cid).eq('session_id', ssid); set({ results: (data || []).map((r:any) => ({ ...r, student_name: r.students?.full_name })), isLoading: false }); },
  fetchTestMarks: async (sid, stid) => { set({ isLoading: true }); const { data } = await supabase.from('exam_marks').select(`*, exams:exam_id (exam_name, total_marks)`).eq('school_id', sid).eq('student_id', stid).order('created_at', { ascending: false }); set({ testMarks: (data || []).map((m:any) => ({ ...m, exam_name: m.exams?.exam_name, total_exam_marks: m.exams?.total_marks })), isLoading: false }); },
  fetchGradingSystems: async (sid) => { const { data } = await supabase.from('grading_systems').select('*').eq('school_id', sid).order('min_percentage', { ascending: false }); set({ gradingSystems: data || [] }); },
  addGradeSystem: async (sid, d) => { const { error } = await supabase.from('grading_systems').insert([{ ...d, school_id: sid }]); if (!error) get().fetchGradingSystems(sid); return !error; },
  calculateResults: async (sid, cid, ssid) => { return true; },
  publishResults: async (sid, cid, ssid) => {
    const { error } = await supabase.from('consolidated_results').update({ published_at: new Date().toISOString() }).eq('school_id', sid).eq('class_id', cid).eq('session_id', ssid);
    return !error;
  },
  subscribe: (sid, cid, ssid) => { 
    const ch = supabase.channel(`res_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'consolidated_results', filter: `school_id=eq.${sid}` }, () => get().fetchResults(sid, cid, ssid))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_assessments', filter: `school_id=eq.${sid}` }, () => {
        const user = useAuthStore.getState().user;
        const tid = user?.selectedStudentId || user?.id;
        if (tid) get().fetchTestMarks(sid, tid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assessment_results', filter: `school_id=eq.${sid}` }, () => {
        const user = useAuthStore.getState().user;
        const tid = user?.selectedStudentId || user?.id;
        if (tid) get().fetchTestMarks(sid, tid);
      })
      .subscribe(); 
    return () => supabase.removeChannel(ch) 
  }
}))

export const useSessionStore = create<any>((set, get) => ({
  activeSession: null, isLoading: false,
  fetchActiveSession: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('academic_sessions').select('*').eq('school_id', sid).eq('is_active', true).maybeSingle(); set({ activeSession: data, isLoading: false }); },
  subscribe: (sid: string) => {
    const channel = supabase
      .channel(`sessions_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'academic_sessions', filter: `school_id=eq.${sid}` }, () => {
        get().fetchActiveSession(sid)
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  },

  createSession: async (sid, name) => {
    set({ isLoading: true });
    const { error } = await supabase.from('academic_sessions').update({ is_active: false }).eq('school_id', sid)
    if (error) {
      set({ isLoading: false });
      return false
    }
    const { error: insError } = await supabase.from('academic_sessions').insert([{ school_id: sid, name, is_active: true }])
    if (!insError) {
      await useAuthStore.getState().refreshUser();
    }
    set({ isLoading: false });
    return !insError
  },
  runAnnualPromotion: async (sid) => {
    set({ isLoading: true });
    try {
      const { data: session } = await supabase.from('academic_sessions').select('id, name').eq('school_id', sid).eq('is_active', true).maybeSingle();
      if (!session) {
        console.error("No active session found");
        set({ isLoading: false });
        return false;
      }

      const { data: students } = await supabase.from('students').select('*').eq('school_id', sid).eq('status', 'active');
      if (!students || students.length === 0) {
        set({ isLoading: false });
        return true;
      }

      const { data: classes } = await supabase.from('classes').select('*').eq('school_id', sid);
      const classMap: any = {};
      (classes || []).forEach(c => {
        if (!classMap[c.name]) classMap[c.name] = [];
        classMap[c.name].push(c);
      });

      const classOrder = ["Nursery", "L.K.G", "U.K.G", "Ist", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];

      const history: any[] = [];
      let successCount = 0;

      for (const student of students) {
        const currentClassName = student.class_name;
        const currentClassIndex = classOrder.indexOf(currentClassName);

        if (currentClassName === "12th") {
          await supabase.from('students').update({ status: 'graduated' }).eq('id', student.id);
          history.push({ student_id: student.id, school_id: sid, event_type: 'Graduation', remarks: 'Graduated from 12th Grade' });
          successCount++;
        } else if (currentClassIndex !== -1 && currentClassIndex < classOrder.length - 1) {
          const nextClassName = classOrder[currentClassIndex + 1];
          const currentClass = (classes || []).find(x => x.id === student.class_id);
          const targetSection = currentClass?.section || 'A';

          const nextClass = (classMap[nextClassName] || []).find((c: any) => c.section === targetSection) 
                           || (classMap[nextClassName] ? classMap[nextClassName][0] : null);

          if (nextClass) {
            // Use the store's promoteStudent to handle reset and history correctly
            const success = await get().promoteStudent(sid, student.id, nextClass.id, nextClass.name, session.id);
            if (success) {
              successCount++;
            }
          }
        } else {
          // If not in standard order, at least update their session ID for the new year
          await supabase.from('students').update({ session_id: session.id }).eq('id', student.id);
        }
      }

      set({ isLoading: false });
      return successCount > 0;
    } catch (err) {
      console.error("Promotion Critical Error:", err);
      set({ isLoading: false });
      return false;
    }
  }}))

export const useWebsiteStore = create<any>((set, get) => ({
  welcomeImages: [],
  gallery: [],
  isLoading: false,

  fetchWelcomeImages: async (sid: string) => {
    set({ isLoading: true });
    const { data } = await supabase
      .from('website_welcome_images')
      .select('*')
      .eq('school_id', sid)
      .order('display_order', { ascending: true });
    set({ welcomeImages: data || [], isLoading: false });
  },

  addWelcomeImage: async (sid: string, imageData: any) => {
    const { error } = await supabase
      .from('website_welcome_images')
      .insert([{ ...imageData, school_id: sid }]);
    if (!error) get().fetchWelcomeImages(sid);
    return !error;
  },

  deleteWelcomeImage: async (sid: string, id: string) => {
    const { error } = await supabase
      .from('website_welcome_images')
      .delete()
      .eq('id', id);
    if (!error) get().fetchWelcomeImages(sid);
    return !error;
  },

  fetchGallery: async (sid: string) => {
    set({ isLoading: true });
    const { data } = await supabase
      .from('website_gallery')
      .select('*')
      .eq('school_id', sid)
      .order('created_at', { ascending: false });
    set({ gallery: data || [], isLoading: false });
  },

  addGalleryItem: async (sid: string, itemData: any) => {
    const { error } = await supabase
      .from('website_gallery')
      .insert([{ ...itemData, school_id: sid }]);
    if (!error) get().fetchGallery(sid);
    return !error;
  },

  deleteGalleryItem: async (sid: string, id: string) => {
    const { error } = await supabase
      .from('website_gallery')
      .delete()
      .eq('id', id);
    if (!error) get().fetchGallery(sid);
    return !error;
  },

  updateStaffLiveStatus: async (sid: string, profileId: string, isLive: boolean) => {
    const { error } = await supabase
      .from('profiles')
      .update({ is_live_on_website: isLive })
      .eq('id', profileId);
    return !error;
  },

  subscribe: (sid: string) => {
    const welcomeChannel = supabase
      .channel(`welcome_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'website_welcome_images', filter: `school_id=eq.${sid}` }, () => get().fetchWelcomeImages(sid))
      .subscribe();

    const galleryChannel = supabase
      .channel(`gallery_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'website_gallery', filter: `school_id=eq.${sid}` }, () => get().fetchGallery(sid))
      .subscribe();

    return () => {
      supabase.removeChannel(welcomeChannel);
      supabase.removeChannel(galleryChannel);
    };
  }
}));

export const useHolidayStore = create<any>((set, get) => ({
  holidays: [], isLoading: false,
  fetchHolidays: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('holidays').select('*').eq('school_id', sid).order('date', { ascending: true }); set({ holidays: data || [], isLoading: false }); },
  addHoliday: async (d) => {
    const { error } = await supabase.from('holidays').insert([d]);
    if (!error) get().fetchHolidays(d.school_id);
    return !error;
  },
  deleteHoliday: async (id) => {
    const { data } = await supabase.from('holidays').select('school_id').eq('id', id).single();
    const { error } = await supabase.from('holidays').delete().eq('id', id);
    if (!error && data) get().fetchHolidays(data.school_id);
    return !error;
  },
  subscribe: (sid) => { const ch = supabase.channel(`hol_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'holidays', filter: `school_id=eq.${sid}` }, () => get().fetchHolidays(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useAdmissionStore = create<any>((set, get) => ({
  applications: [], isLoading: false,
  fetchApplications: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('admission_applications').select('*').eq('school_id', sid).order('created_at', { ascending: false }); set({ applications: data || [], isLoading: false }); },
  fetchApplicationDetails: async (aid) => { const [e, d] = await Promise.all([supabase.from('admission_exams').select('*').eq('application_id', aid), supabase.from('admission_documents').select('*').eq('application_id', aid)]); return { exams: e.data || [], documents: d.data || [] } },
  updateApplicationStatus: async (id, s) => { const { error } = await supabase.from('admission_applications').update({ status: s }).eq('id', id); return !error; },
  subscribe: (sid) => { const ch = supabase.channel(`adm_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'admission_applications', filter: `school_id=eq.${sid}` }, () => get().fetchApplications(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useStaffStore = create<any>((set, get) => ({
  staffList: [], isLoading: false,
  fetchStaff: async (sid) => { set({ isLoading: true }); const { data } = await supabase.from('profiles').select('id, full_name, role, email, phone, specialization, avatar_url, is_live_on_website, is_active').eq('school_id', sid).in('role', ['teacher', 'accountant', 'principal', 'library_manager', 'warden', 'driver', 'conductor', 'assistant']); set({ staffList: data || [], isLoading: false }); },
  fetchStaffDetails: async (sid) => { const [a, l, s, p, sl] = await Promise.all([supabase.from('staff_attendance').select('*').eq('teacher_id', sid).limit(30), supabase.from('staff_leaves').select('*').eq('staff_id', sid), supabase.from('staff_salaries').select('*').eq('staff_id', sid).maybeSingle(), supabase.from('staff_performance').select('*').eq('staff_id', sid), supabase.from('salary_slips').select('*').eq('staff_id', sid)]); return { attendance: a.data || [], leaves: l.data || [], salary: s.data || null, performance: p.data || [], slips: sl.data || [] } },
  addStaff: async (sid, d) => {
    try {
      const r = await fetch('/api/school/admin/create-user', { 
        method: 'POST', 
        body: JSON.stringify({ ...d, school_id: sid, full_name: d.name }) 
      }); 
      if (r.ok) get().fetchStaff(sid); 
      return r.ok; 
    } catch (e) {
      console.error("Add staff error:", e);
      return false;
    }
  },
  updateStaff: async (sid, tid, d) => {
    const { error } = await supabase.from('profiles').update(d).eq('id', tid);
    if (!error) get().fetchStaff(sid);
    return !error;
  },
  subscribe: (sid) => { const ch = supabase.channel(`staff_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `school_id=eq.${sid}` }, () => get().fetchStaff(sid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useComplaintStore = create<any>((set, get) => ({
  complaints: [], isLoading: false,
  fetchComplaints: async (sid, targetId, profileId, targetRole) => { 
    set({ isLoading: true }); 
    let query = supabase.from('complaints').select(`
      *,
      filer:profile_id (full_name, role, phone, address, avatar_url),
      student:student_id (full_name, id_card_photo_url, classes:class_id (name, section)),
      target:target_id (full_name)
    `).eq('school_id', sid);

    if (profileId) {
      query = query.eq('profile_id', profileId);
    } else if (targetRole === 'principal') {
      query = targetId
        ? query.or(`target_role.eq.principal,target_id.eq.${targetId}`)
        : query.eq('target_role', 'principal');
    } else if (targetId) {
      query = query.eq('target_id', targetId);
    }

    const { data } = await query.order('created_at', { ascending: false });

    set({
      complaints: (data || []).map((c: any) => ({
        ...c,
        from_name: c.filer?.full_name || 'Anonymous',
        from_avatar: c.filer?.avatar_url || null,
        from_phone: c.filer?.phone || 'N/A',
        from_address: c.filer?.address || 'N/A',
        student_name: c.student?.full_name || 'N/A',
        student_photo: c.student?.id_card_photo_url || null,
        student_class: c.student?.classes ? `${c.student.classes.name}-${c.student.classes.section}` : 'N/A',
        target_name: c.target?.full_name || 'School Office'
      })),
      isLoading: false
    });  },
  addComplaint: async (d) => {
    const { error } = await supabase.from('complaints').insert([d]);
    if (!error) {
      if (d.profile_id) get().fetchComplaints(d.school_id, undefined, d.profile_id);
      else get().fetchComplaints(d.school_id, d.target_id, undefined, d.target_role);
    }
    return !error;
  },
  resolveComplaint: async (id, msg) => {
    const { data: comp } = await supabase.from('complaints').select('school_id').eq('id', id).single();
    const { error } = await supabase.from('complaints').update({
      status: 'resolved',
      resolution_message: msg,
      resolved_at: new Date().toISOString()
    }).eq('id', id);
    if (!error && comp) get().fetchComplaints(comp.school_id);
    return !error;
  },
  subscribe: (sid, targetId, profileId, targetRole) => { const ch = supabase.channel(`comp_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'complaints', filter: `school_id=eq.${sid}` }, () => get().fetchComplaints(sid, targetId, profileId, targetRole)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useCertificationStore = create<any>((set, get) => ({
  certificates: [], isLoading: false,
  fetchCertificates: async (sid, cid, stid, tid, subid, date, type) => {
    set({ isLoading: true });
    let q = supabase.from('certificates').select(`*, students:student_id (full_name, father_name, mother_name, aadhar_card_number, pen_number, address, class_name, religion, caste_category, admission_number, roll_number), classes:class_id (name, section), profiles:teacher_id (full_name)`).eq('school_id', sid);
    if (cid && cid !== 'all') q = q.eq('class_id', cid);
    if (stid) q = q.eq('student_id', stid);
    if (tid) q = q.eq('teacher_id', tid);
    if (subid) q = q.eq('subject_id', subid);
    if (date) q = q.eq('issue_date', date);
    if (type && type !== 'all') q = q.eq('certificate_type', type);

    const { data } = await q.order('created_at', { ascending: false });
    set({
      certificates: (data || []).map((c: any) => ({
        ...c,
        student_name: c.student_name || c.students?.full_name || 'N/A',
        student_father_name: c.students?.father_name,
        student_mother_name: c.students?.mother_name,
        student_aadhar_card_number: c.students?.aadhar_card_number,
        student_pen_number: c.students?.pen_number,
        student_address: c.students?.address,
        student_class_name: c.students?.class_name,
        student_religion: c.students?.religion,
        student_caste_category: c.students?.caste_category,
        student_admission_number: c.students?.admission_number,
        student_roll_number: c.students?.roll_number,
        class_name: `${c.classes?.name || ''}-${c.classes?.section || ''}`,
        class_section: c.classes?.section,
        teacher_name: c.profiles?.full_name || 'System'
      })),
      isLoading: false
    });
  },
  issueCertificate: async (d: any) => {
    const { error } = await supabase.from('certificates').insert([d]);
    if (error) {
      console.error("Issue certificate error:", error);
      toast.error(`Database Error (${error.code}): ${error.message}`);
    }
    if (!error) get().fetchCertificates(d.school_id);
    return !error;
  },
  updateCertificate: async (id: string, sid: string, d: any) => {
    const { error } = await supabase.from('certificates').update(d).eq('id', id).eq('school_id', sid);
    if (error) {
      console.error("Update certificate error:", error);
      toast.error(`Database Error (${error.code}): ${error.message}`);
    }
    if (!error) get().fetchCertificates(sid);
    return !error;
  },
  finalIssueCertificate: async (id: string, sid: string, reviewerId: string, d: any) => {
    const payload = {
      ...d,
      approval_status: 'issued',
      verified_by: reviewerId,
      verified_at: new Date().toISOString(),
      issued_at: new Date().toISOString()
    };
    const { error } = await supabase
      .from('certificates')
      .update(payload)
      .eq('id', id)
      .eq('school_id', sid);
    if (error) {
      console.error("Final issue certificate error:", error);
      toast.error(`Database Error (${error.code}): ${error.message}`);
    }
    if (!error) get().fetchCertificates(sid);
    return !error;
  },
  rejectCertificate: async (id: string, sid: string, reviewerId: string, reason = '') => {
    const { error } = await supabase
      .from('certificates')
      .update({
        approval_status: 'rejected',
        verified_by: reviewerId,
        verified_at: new Date().toISOString(),
        rejection_reason: reason
      })
      .eq('id', id)
      .eq('school_id', sid)
      .eq('approval_status', 'pending');
    if (error) {
      console.error("Reject certificate error:", error);
      toast.error(`Database Error (${error.code}): ${error.message}`);
    }
    if (!error) get().fetchCertificates(sid);
    return !error;
  },
  deleteCertificate: async (id: string, sid: string) => {
    const { error } = await supabase.from('certificates').delete().eq('id', id);
    if (error) {
      console.error("Delete certificate error:", error);
      toast.error("Failed to delete certificate");
    }
    if (!error) get().fetchCertificates(sid);
    return !error;
  },
  subscribe: (sid: string, cid?: any, stid?: any, tid?: any, subid?: any, date?: any, type?: any) => {
    const ch = supabase.channel(`certs_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'certificates', filter: `school_id=eq.${sid}` }, () => {
        get().fetchCertificates(sid, cid, stid, tid, subid, date, type)
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }
}))

export const useMarksheetStore = create<any>((set, get) => ({
  results: [], academicResults: [], isLoading: false,
  fetchResults: async (sid, eid, stid) => {
    // Old fallback
    set({ isLoading: true });
    let q = supabase.from('results').select('*, exam:exam_id (*), students:student_id (full_name)').eq('school_id', sid);
    if (eid) q = q.eq('exam_id', eid);
    if (stid) q = q.eq('student_id', stid);
    const { data } = await q;
    set({ results: data || [], isLoading: false });
  },
  fetchAcademicResults: async (sid, stid) => {
    set({ isLoading: true });
    // Fetch all academic assessment results for this student
    const { data: resultsData, error } = await supabase
      .from('assessment_results')
      .select('*, assessment:assessment_id(*)')
      .eq('student_id', stid);

    if (error) {
      console.error("Fetch academic results error:", error);
      set({ academicResults: [], isLoading: false });
      return;
    }

    // Filter only Academic Exams
    const academicTests = (resultsData || []).filter((r: any) => 
      r.assessment?.assessment_type === 'Academic Exam' || 
      ['Unit Test 1', 'Quarterly', 'Half Yearly', 'Unit Test 2', 'Final Year'].includes(r.assessment?.exam_category)
    );

    // Group by subject
    const subjectMap: Record<string, any> = {};

    academicTests.forEach((r: any) => {
      const subject = r.assessment?.subject;
      const term = r.assessment?.exam_category; // Unit Test 1, Half Yearly, Unit Test 2, Final Year
      if (!subjectMap[subject]) {
        subjectMap[subject] = {
          id: subject,
          subject: subject,
          max_marks: 0,
          passing_marks: 0,
          unit_test_1: 0,
          quarterly: 0,
          half_yearly: 0,
          unit_test_2: 0,
          final_year: 0,
          total: 0
        };
      }
      
      const marks = Number(r.marks_obtained) || 0;
      subjectMap[subject].max_marks += Number(r.assessment?.max_marks) || 100;
      subjectMap[subject].passing_marks += Number(r.assessment?.passing_marks) || 33;
      if (term === 'Unit Test 1' || term === 'Quarterly') {
        subjectMap[subject].unit_test_1 = marks;
        subjectMap[subject].quarterly = marks;
      }
      if (term === 'Half Yearly') subjectMap[subject].half_yearly = marks;
      if (term === 'Unit Test 2') subjectMap[subject].unit_test_2 = marks;
      if (term === 'Final Year' || term === 'Final') subjectMap[subject].final_year = marks;
      
      subjectMap[subject].total = subjectMap[subject].unit_test_1 + subjectMap[subject].half_yearly + subjectMap[subject].unit_test_2 + subjectMap[subject].final_year;
    });

    set({ academicResults: Object.values(subjectMap), isLoading: false });
  },
  subscribe: (sid, eid, stid) => {
    // Keep generic sub for updates
    const ch = supabase.channel(`marksheet_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'assessment_results', filter: `student_id=eq.${stid}` }, () => {
      if (stid) get().fetchAcademicResults(sid, stid);
    }).subscribe();
    return () => supabase.removeChannel(ch)
  }
}))

export const useExamStore = create<any>((set, get) => ({
  exams: [], isLoading: false,
  fetchExams: async (sid, cid) => {
    set({ isLoading: true });
    let q = supabase.from('exam_sheets').select('*').eq('school_id', sid);
    if (cid) q = q.eq('class_id', cid);
    const { data, error } = await q;
    if (error) console.error("Fetch exams error:", error);
    set({ exams: data || [], isLoading: false });
  },
  addExam: async (sid, d) => { const { error } = await supabase.from('exam_sheets').insert([{ ...d, school_id: sid }]); if (!error) get().fetchExams(sid); return !error; },
  subscribe: (sid, cid) => { const ch = supabase.channel(`exams_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'exam_sheets', filter: `school_id=eq.${sid}` }, () => get().fetchExams(sid, cid)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useSyllabusStore = create<any>((set, get) => ({
  chapters: [], isLoading: false,
  fetchChapters: async (sid, tid, cid, subject) => {
    set({ isLoading: true });
    let q = supabase.from('syllabus_chapters').select(`*, classes:class_id (name, section), profiles:teacher_id (full_name)`).eq('school_id', sid);
    if (tid) q = q.eq('teacher_id', tid);
    if (cid) q = q.eq('class_id', cid);
    if (subject) q = q.eq('subject', subject);
    const { data } = await q.order('created_at', { ascending: true });
    set({ chapters: data || [], isLoading: false });
  },
  addChapter: async (d) => {
    const { error } = await supabase.from('syllabus_chapters').insert([d]);
    if (!error) get().fetchChapters(d.school_id, d.teacher_id, d.class_id, d.subject);
    return !error;
  },
  updateChapterStatus: async (id, status) => {
    const { error } = await supabase.from('syllabus_chapters').update({ status }).eq('id', id);
    if (!error) {
      const { user } = useAuthStore.getState();
      if (user?.schoolId) {
        // Refresh based on context
        const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id;
        if (assignedClassId) get().fetchChapters(user.schoolId, null, assignedClassId);
        else if (user?.id) get().fetchChapters(user.schoolId, user.id);
      }
    }
    return !error;
  },
  subscribe: (sid, tid, cid) => { 
    const ch = supabase.channel(`syll_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'syllabus_chapters', filter: `school_id=eq.${sid}` }, () => {
        if (tid) get().fetchChapters(sid, tid, cid);
        else get().fetchChapters(sid, null, cid);
      }).subscribe(); 
    return () => supabase.removeChannel(ch) 
  }
}))

export const useAssessmentStore = create<any>((set, get) => ({
  assessments: [], results: [], isLoading: false,
  fetchAssessments: async (sid, cid, type) => { 
    set({ isLoading: true }); 
    let q = supabase.from('academic_assessments').select('*').eq('school_id', sid); 
    if (cid) q = q.eq('class_id', cid); 
    if (type) {
      if (type === 'Exam') {
        q = q.in('assessment_type', ['Exam', 'Academic Exam']);
      } else if (type === 'Test') {
        q = q.in('assessment_type', ['Test', 'Class Test']);
      } else {
        q = q.eq('assessment_type', type);
      }
    }
    const { data } = await q.order('date', { ascending: false }); 
    set({ assessments: data || [], isLoading: false }); 
  },
  fetchResults: async (aid) => {
    set({ isLoading: true, results: [] });
    const { data, error } = await supabase.from('assessment_results').select('*').eq('assessment_id', aid);
    if (error) console.error("Fetch assessment results error:", error.message);
    set({ results: data || [], isLoading: false });
  },
  submitResults: async (aid, records) => { 
    const { error } = await supabase.from('assessment_results').upsert(records, { onConflict: 'assessment_id,student_id' }); 
    if (error) {
      console.error("Save assessment results error:", error.message, error.details, error.hint);
      toast.error(`Result save failed: ${error.message}`);
    }
    if (!error) await get().fetchResults(aid);
    return !error; 
  },
  publishAssessment: async (aid) => {
    const { error } = await supabase.from('academic_assessments').update({ is_published: true }).eq('id', aid);
    return !error;
  },
  publishResults: async (aid) => {
    const { error } = await supabase.from('academic_assessments').update({ results_published: true }).eq('id', aid);
    if (error) {
      console.error("Publish assessment results error:", error.message);
      toast.error(`Publish failed: ${error.message}`);
    }
    return !error;
  },
  createAssessment: async (d) => {
    let { error } = await supabase.from('academic_assessments').insert([d]);
    if (error?.code === 'PGRST204' && d.chapter_id) {
      const legacyPayload = { ...d };
      delete legacyPayload.chapter_id;
      ({ error } = await supabase.from('academic_assessments').insert([legacyPayload]));
    }
    if (error) {
      console.error("Create assessment error:", error.message, error.details, error.hint);
      toast.error(`Test creation failed: ${error.message}`);
    }
    return !error;
  },
  createAssessments: async (dataArr) => { const { error } = await supabase.from('academic_assessments').insert(dataArr); return !error; },
  subscribe: (sid, cid, type) => { const ch = supabase.channel(`ass_${sid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'academic_assessments', filter: `school_id=eq.${sid}` }, () => get().fetchAssessments(sid, cid, type)).subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useHomeworkStore = create<any>((set, get) => ({
  homeworks: [], submissions: [], activeSubmissionHomeworkId: null, activeSubmissionClassId: null, isLoading: false,
  fetchSchoolHomework: async (sid, cid) => { set({ isLoading: true }); let q = supabase.from('homework').select(`*, profiles:teacher_id (full_name), classes:class_id (name, section), chapters:chapter_id (chapter_name, status)`).eq('school_id', sid); if (cid) q = q.eq('class_id', cid); const { data } = await q.order('due_date', { ascending: false }); set({ homeworks: data || [], isLoading: false }); },
  fetchTeacherHomework: async (sid, tid, date) => {
    set({ isLoading: true });
    let q = supabase.from('homework').select(`*, classes:class_id (name, section)`).eq('school_id', sid).eq('teacher_id', tid);
    if (date) q = q.eq('due_date', date);
    const { data } = await q.order('created_at', { ascending: false });
    set({ homeworks: data || [], isLoading: false });
  },
  addHomework: async (d) => {
    const { error } = await supabase.from('homework').insert([d]);
    if (!error) {
      const { user } = useAuthStore.getState();
      if (user?.id) get().fetchTeacherHomework(d.school_id, user.id);
    }
    return !error;
  },
  updateHomework: async (id, d) => {
    const { error } = await supabase.from('homework').update(d).eq('id', id);
    if (!error) {
      const { user } = useAuthStore.getState();
      if (user?.id && user?.schoolId) get().fetchTeacherHomework(user.schoolId, user.id);
    }
    return !error;
  },
  finalizeCopyCheck: async (sid, hid, records) => {
    try {
      // 1. Prepare submission records
      const submissions = records.map((r: any) => ({
        school_id: sid,
        homework_id: hid,
        student_id: r.student_id,
        status: r.status,
        reason: r.reason,
        grade: r.grade,
        teacher_feedback: r.teacher_feedback,
        graded_at: new Date().toISOString()
      }));

      // 2. Upsert submission records
      const { error: subError } = await supabase
        .from('homework_submissions')
        .upsert(submissions, { onConflict: 'homework_id,student_id' });

      if (subError) {
        console.error("Submission Upsert Error:", subError.message, subError.details, subError.hint);
        throw subError;
      }

      // 3. Update homework status and finalized flag
      const { error: hwError } = await supabase
        .from('homework')
        .update({ 
          status: 'Closed', 
          copy_check_finalized: true 
        })
        .eq('id', hid);

      if (hwError) {
        console.error("Homework Update Error:", hwError.message, hwError.details, hwError.hint);
        throw hwError;
      }

      return true;
    } catch (err: any) {
      console.error("Finalize Copy Check Error:", err.message || err);
      return false;
    }
  },
  submitHomework: async (sid: any, d: any) => {
    const { error } = await supabase.from('homework_submissions').upsert([
      { ...d, school_id: sid }
    ], { onConflict: 'homework_id,student_id' });
    return !error;
  },
  fetchSubmissions: async (hid: any) => { const { data } = await supabase.from('homework_submissions').select(`*, students:student_id (full_name)`).eq('homework_id', hid); set({ submissions: (data || []).map((s:any) => ({ ...s, student_name: s.students?.full_name })) }); },
  fetchHomeworkRoster: async (sid: string, hid: string, cid: string) => {
    set({ activeSubmissionHomeworkId: hid, activeSubmissionClassId: cid });
    const [studentsResult, submissionsResult] = await Promise.all([
      supabase.from('students').select('id, full_name, roll_number').eq('school_id', sid).eq('class_id', cid).order('full_name'),
      supabase.from('homework_submissions').select('*').eq('school_id', sid).eq('homework_id', hid)
    ]);
    const submissionByStudent = new Map((submissionsResult.data || []).map((item: any) => [item.student_id, item]));
    const roster = (studentsResult.data || []).map((student: any) => {
      const submission: any = submissionByStudent.get(student.id);
      return {
        ...(submission || {}),
        id: submission?.id || `unchecked-${student.id}`,
        student_id: student.id,
        student_name: student.full_name,
        roll_number: student.roll_number,
        status: submission?.status || 'Unchecked',
        is_checked: submission?.status === 'Checked'
      };
    });
    set({ submissions: roster });
  },
  subscribe: (sid: any, tid: any, cid: any) => { const ch = supabase.channel(`hw_${sid}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'homework', filter: `school_id=eq.${sid}` }, () => { if (tid) get().fetchTeacherHomework(sid, tid); else get().fetchSchoolHomework(sid, cid); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'homework_submissions', filter: `school_id=eq.${sid}` }, () => {
      const hid = get().activeSubmissionHomeworkId;
      const activeCid = get().activeSubmissionClassId;
      if (hid && activeCid) get().fetchHomeworkRoster(sid, hid, activeCid);
    })
    .subscribe(); return () => supabase.removeChannel(ch) }
}))

export const useAssistantStore = create<any>((set) => ({
  assistants: [],
  isLoading: false,
  fetchAssistants: async (sid: string) => {
    set({ isLoading: true });
    const { data } = await supabase.from('profiles').select('*').eq('school_id', sid).eq('role', 'assistant');
    set({ assistants: (data || []).map((p: any) => ({ id: p.id, name: p.full_name, email: p.email })), isLoading: false });
  }
}))

export const useAssignmentStore = create<any>((set, get) => ({
  assistants: [],
  librarians: [],
  labManagers: [],
  wardens: [],
  classes: [],
  labs: [],
  hostels: [],
  isLoading: false,
  fetchAssignments: async (sid: any) => {
    set({ isLoading: true });
    // Fetch all functional_assignments joined with profiles for the school
    const { data, error } = await supabase
      .from('functional_assignments')
      .select(`*, profiles:teacher_id (id, full_name, email, phone, role)`)
      .eq('school_id', sid);
    
    if (!error && data) {
      const assistants = data
        .filter((a: any) => a.role_type === 'assistant')
        .map((a: any) => ({ ...a.profiles, assignment_id: a.id, target_id: a.target_id }));
      const librarians = data
        .filter((a: any) => a.role_type === 'librarian')
        .map((a: any) => ({ ...a.profiles, assignment_id: a.id, id: a.teacher_id, target_id: a.target_id }));
      const labManagers = data
        .filter((a: any) => a.role_type === 'lab_teacher')
        .map((a: any) => ({ ...a.profiles, assignment_id: a.id, id: a.teacher_id, target_id: a.target_id }));
      const wardens = data
        .filter((a: any) => a.role_type === 'warden')
        .map((a: any) => ({ ...a.profiles, assignment_id: a.id, id: a.teacher_id, target_id: a.target_id }));

      set({ 
        assistants, 
        librarians, 
        labManagers, 
        wardens, 
        isLoading: false 
      });
    } else {
      set({ 
        assistants: [], 
        librarians: [], 
        labManagers: [], 
        wardens: [], 
        isLoading: false 
      });
    }
  },
  fetchClasses: async (sid: any) => { const { data } = await supabase.from('classes').select('*').eq('school_id', sid); set({ classes: data || [] }); },
  fetchLabs: async (sid: any) => { const { data } = await supabase.from('labs').select('*').eq('school_id', sid); set({ labs: data || [] }); },
  fetchHostels: async (sid: any) => { const { data } = await supabase.from('hostels').select('*').eq('school_id', sid); set({ hostels: data || [] }); },
  assignRole: async (sid: any, uid: any, role: any, targetId: any) => {
    const payload: any = {
      school_id: sid,
      role_type: role,
      teacher_id: uid,
      target_id: targetId || null
    };

    const { error } = await supabase.from('functional_assignments').upsert(payload, { 
      onConflict: 'school_id,role_type,target_id' 
    });
    
    if (error) {
      console.error("Assignment error:", error.message, error.details, error.hint);
      toast.error(`Database Error: ${error.message}`);
      return false;
    }

    get().fetchAssignments(sid);
    return true;
  },
  revokeRole: async (sid: any, aid: any) => {
    const { error } = await supabase.from('functional_assignments').delete().eq('id', aid);
    if (error) {
      console.error("Revoke error:", error.message);
      toast.error("Failed to revoke role");
      return false;
    }
    get().fetchAssignments(sid);
    return true;
  },
  subscribe: (sid: any) => {
    const ch = supabase.channel(`assigns_${sid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'functional_assignments', filter: `school_id=eq.${sid}` }, () => get().fetchAssignments(sid))
      .subscribe();
    return () => supabase.removeChannel(ch)
  }
}))

export const useSchoolDetailsStore = create<any>((set, get) => ({
  details: null, 
  fetchDetails: async (id: string) => { 
    const { data } = await supabase.from('schools').select('*').eq('id', id).maybeSingle(); 
    set({ details: data }); 
  },
  updateDetails: async (id: string, d: any) => {
    const { error } = await supabase.from('schools').update(d).eq('id', id);
    if (error) {
      console.error("Update school details error:", error);
      toast.error("Database error: " + error.message);
    }
    if (!error) get().fetchDetails(id);
    return !error;
  }
}))
