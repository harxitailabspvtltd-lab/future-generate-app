-- ============================================================
-- Future Generate School (F.G.S)
-- Master A-to-Z Supabase SQL - runnable order
-- Base schema runs first, then feature migrations/fixes.
-- Legacy duplicate base files skipped: fgs_full_backend.sql, setup_database.sql
-- ============================================================

-- Helper: add a table to Supabase realtime only when it exists and is not already added.
CREATE OR REPLACE PROCEDURE public.add_table_to_realtime_once(p_schema TEXT, p_table TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  IF to_regclass(format('%I.%I', p_schema, p_table)) IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = p_schema
      AND tablename = p_table
  ) THEN
    EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I.%I', p_schema, p_table);
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END;
$$;


-- ============================================================
-- 01. initialize_complete_erp.sql
-- ============================================================

-- ====================================================================================
-- Future Generate School (F.G.S): COMPREHENSIVE CONSOLIDATED ERP INITIALIZATION
-- ====================================================================================

-- 0. CLEAN RESET (Safe cleanup)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.get_my_role() CASCADE;
DROP FUNCTION IF EXISTS public.get_my_school_id() CASCADE;
DROP FUNCTION IF EXISTS public.is_fully_authorized() CASCADE;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Schools Table (Multi-tenancy)
CREATE TABLE IF NOT EXISTS schools (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  school_code TEXT UNIQUE NOT NULL,
  address TEXT,
  phone TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'deactivated')),
  periods_per_day INTEGER DEFAULT 8,
  period_duration INTEGER DEFAULT 45,
  lunch_duration INTEGER DEFAULT 30,
  school_start_time TIME DEFAULT '08:00:00',
  staff_late_time TIME DEFAULT '08:00:00',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Profiles Table (Global User Accounts)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  role TEXT NOT NULL CHECK (role IN ('principal', 'teacher', 'accountant', 'parent', 'assistant', 'system_admin')),
  email TEXT,
  full_name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  specialization TEXT,
  phone TEXT,
  address TEXT,
  avatar_url TEXT,
  is_live_on_website BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Academic Sessions Table (April to March Logic)
CREATE TABLE IF NOT EXISTS academic_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  start_date DATE DEFAULT '2026-04-01',
  end_date DATE DEFAULT '2027-03-31',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Classes Table
CREATE TABLE IF NOT EXISTS classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  section TEXT NOT NULL,
  class_teacher_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, name, section)
);

-- 5. Students Table
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
  class_name TEXT,
  roll_number INTEGER,
  full_name TEXT NOT NULL,
  gender TEXT,
  father_name TEXT,
  mother_name TEXT,
  parent_phone TEXT,
  address TEXT,
  dob DATE,
  blood_group TEXT,
  admission_number TEXT,
  admission_date DATE DEFAULT CURRENT_DATE,
  aadhar_card_number TEXT,
  pen_number TEXT,
  caste_category TEXT,
  religion TEXT,
  session_id UUID REFERENCES academic_sessions(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'graduated', 'left', 'failed', 'transferred')),
  added_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, admission_number)
);

-- 6. Functional Assignments Table (Librarian, Assistant Teacher, Warden, etc.)
CREATE TABLE IF NOT EXISTS functional_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  role_type TEXT NOT NULL CHECK (role_type IN ('assistant', 'librarian', 'lab_manager', 'warden')),
  teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  target_id UUID, -- References class_id, lab_id, or hostel_id
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, role_type, target_id)
);

-- 7. Fee Categories Table
CREATE TABLE IF NOT EXISTS fee_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  category_name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Fee Types Table
CREATE TABLE IF NOT EXISTS fee_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  amount DECIMAL NOT NULL,
  frequency TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Student Fee Structures Table
CREATE TABLE IF NOT EXISTS student_fee_structures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  monthly_fee DECIMAL DEFAULT 0,
  practical_fee DECIMAL DEFAULT 0,
  building_fee DECIMAL DEFAULT 0,
  electric_fee DECIMAL DEFAULT 0,
  bus_fee DECIMAL DEFAULT 0,
  discount_amount DECIMAL NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  discount_reason TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 10. Previous Dues Table
CREATE TABLE IF NOT EXISTS previous_dues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 11. Scholarships Table
CREATE TABLE IF NOT EXISTS scholarships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Fees Table (Manual Fee Addition by Accountant)
CREATE TABLE IF NOT EXISTS fees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  receipt_no TEXT UNIQUE,
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'COD', 'Online')),
  status TEXT DEFAULT 'paid' CHECK (status IN ('paid', 'pending', 'cancelled')),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Fee Installments Table
CREATE TABLE IF NOT EXISTS fee_installments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  due_date DATE,
  status TEXT DEFAULT 'Unpaid' CHECK (status IN ('Paid', 'Unpaid', 'Partially Paid')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Timetables Table
CREATE TABLE IF NOT EXISTS timetables (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
  period_number INTEGER NOT NULL,
  day_of_week TEXT NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  teacher_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  start_time TIME,
  end_time TIME
);

-- 15. Attendance Table
CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  date DATE DEFAULT CURRENT_DATE,
  status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'Leave')),
  remarks TEXT,
  marked_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, student_id, date)
);

-- 16. Homework Table
CREATE TABLE IF NOT EXISTS homework (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  homework_type TEXT,
  due_date DATE,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 17. Homework Submissions (Copy checking logic)
CREATE TABLE IF NOT EXISTS homework_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  homework_id UUID REFERENCES homework(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  file_url TEXT,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Checked', 'Resubmit')),
  teacher_remarks TEXT,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(homework_id, student_id)
);

-- 18. Exam Sheets Table
CREATE TABLE IF NOT EXISTS exam_sheets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
  subject TEXT NOT NULL,
  exam_date DATE,
  max_marks INTEGER DEFAULT 100,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 19. Results Table
CREATE TABLE IF NOT EXISTS results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  exam_id UUID REFERENCES exam_sheets(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  marks_obtained DECIMAL NOT NULL,
  result_status TEXT CHECK (result_status IN ('Pass', 'Fail')),
  teacher_remarks TEXT,
  announced_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(exam_id, student_id)
);

-- 20. Live Sessions Table (Video classes)
CREATE TABLE IF NOT EXISTS live_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES classes(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  topic TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  duration INTEGER DEFAULT 40, -- Minutes
  meeting_link TEXT NOT NULL,
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 21. Complaints Table (Direct feedback with resolved messages)
CREATE TABLE IF NOT EXISTS complaints (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL, -- User filing the complaint
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  target_role TEXT CHECK (target_role IN ('principal', 'teacher')),
  target_id UUID REFERENCES profiles(id) ON DELETE SET NULL, -- Target teacher (if any)
  category TEXT DEFAULT 'Academic',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'resolved')),
  resolution_message TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 22. Subject Groups Table
CREATE TABLE IF NOT EXISTS subject_groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  group_name TEXT NOT NULL,
  subjects TEXT[] NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 23. Board Results Table
CREATE TABLE IF NOT EXISTS board_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  board_name TEXT NOT NULL,
  exam_year INTEGER NOT NULL,
  roll_no TEXT NOT NULL,
  total_marks DECIMAL,
  percentage DECIMAL,
  grade TEXT,
  result_file_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, board_name, exam_year)
);

-- ====================================================================================
-- SECURE HELPER FUNCTIONS (Avoids recursive policy trigger loops)
-- ====================================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS UUID AS $$
  SELECT school_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_fully_authorized()
RETURNS BOOLEAN AS $$
DECLARE
  v_role TEXT;
  v_is_active BOOLEAN;
  v_school_status TEXT;
BEGIN
  SELECT p.role, p.is_active, s.status INTO v_role, v_is_active, v_school_status
  FROM public.profiles p
  LEFT JOIN public.schools s ON p.school_id = s.id
  WHERE p.id = auth.uid();

  IF v_role = 'system_admin' THEN
    RETURN TRUE;
  END IF;

  RETURN (COALESCE(v_is_active, FALSE) = TRUE AND v_school_status = 'verified');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ====================================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================================

ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE functional_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE previous_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholarships ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE subject_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_results ENABLE ROW LEVEL SECURITY;

-- 1. Schools Table Policies
DROP POLICY IF EXISTS "Schools Public Access" ON schools;
CREATE POLICY "Schools Public Access" ON schools FOR ALL USING (true) WITH CHECK (true);

-- 2. Profiles Table Policies
DROP POLICY IF EXISTS "Profiles Multi-tenant Access" ON profiles;
CREATE POLICY "Profiles Multi-tenant Access" ON profiles FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR school_id = public.get_my_school_id()
  OR id = auth.uid()
);

-- 3. Academic Sessions Table Policies
DROP POLICY IF EXISTS "Academic Sessions Tenant Policy" ON academic_sessions;
CREATE POLICY "Academic Sessions Tenant Policy" ON academic_sessions FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 4. Classes Table Policies
DROP POLICY IF EXISTS "Classes Access" ON classes;
CREATE POLICY "Classes Access" ON classes FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 5. Students Table Policies (Principal accesses all, Teacher can insert/update in their class, others read/write within tenant)
DROP POLICY IF EXISTS "Students Access" ON students;
CREATE POLICY "Students Access" ON students FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Functional Assignments Table Policies
DROP POLICY IF EXISTS "Functional Assignments Access" ON functional_assignments;
CREATE POLICY "Functional Assignments Access" ON functional_assignments FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 7. Fee Categories Table Policies
DROP POLICY IF EXISTS "Fee Categories Tenant Policy" ON fee_categories;
CREATE POLICY "Fee Categories Tenant Policy" ON fee_categories FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 8. Fee Types Table Policies
DROP POLICY IF EXISTS "Fee Types Tenant Policy" ON fee_types;
CREATE POLICY "Fee Types Tenant Policy" ON fee_types FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 9. Student Fee Structures Table Policies
DROP POLICY IF EXISTS "Student Fee Structures Tenant Policy" ON student_fee_structures;
CREATE POLICY "Student Fee Structures Tenant Policy" ON student_fee_structures FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 10. Previous Dues Table Policies
DROP POLICY IF EXISTS "Previous Dues Tenant Policy" ON previous_dues;
CREATE POLICY "Previous Dues Tenant Policy" ON previous_dues FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 11. Scholarships Table Policies
DROP POLICY IF EXISTS "Scholarships Tenant Policy" ON scholarships;
CREATE POLICY "Scholarships Tenant Policy" ON scholarships FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 12. Fees Table Policies (Accountant has edit rights, others read-only within tenant)
DROP POLICY IF EXISTS "Fees Access" ON fees;
CREATE POLICY "Fees Access" ON fees FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 13. Fee Installments Table Policies
DROP POLICY IF EXISTS "Fee Installments Tenant Policy" ON fee_installments;
CREATE POLICY "Fee Installments Tenant Policy" ON fee_installments FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 14. Timetables Table Policies
DROP POLICY IF EXISTS "Timetables Access" ON timetables;
CREATE POLICY "Timetables Access" ON timetables FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 15. Attendance Table Policies
DROP POLICY IF EXISTS "Attendance Access" ON attendance;
CREATE POLICY "Attendance Access" ON attendance FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 16. Homework Table Policies
DROP POLICY IF EXISTS "Homework Access" ON homework;
CREATE POLICY "Homework Access" ON homework FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 17. Homework Submissions Table Policies
DROP POLICY IF EXISTS "Homework Submissions Access" ON homework_submissions;
CREATE POLICY "Homework Submissions Access" ON homework_submissions FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 18. Exam Sheets Table Policies
DROP POLICY IF EXISTS "Exam Sheets Access" ON exam_sheets;
CREATE POLICY "Exam Sheets Access" ON exam_sheets FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 19. Results Table Policies
DROP POLICY IF EXISTS "Results Access" ON results;
CREATE POLICY "Results Access" ON results FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 20. Live Sessions Table Policies
DROP POLICY IF EXISTS "Live Sessions Access" ON live_sessions;
CREATE POLICY "Live Sessions Access" ON live_sessions FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 21. Complaints Table Policies
DROP POLICY IF EXISTS "Complaints Access" ON complaints;
CREATE POLICY "Complaints Access" ON complaints FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 22. Subject Groups Table Policies
DROP POLICY IF EXISTS "Subject Groups Access" ON subject_groups;
CREATE POLICY "Subject Groups Access" ON subject_groups FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 23. Board Results Table Policies
DROP POLICY IF EXISTS "Board Results Access" ON board_results;
CREATE POLICY "Board Results Access" ON board_results FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- ====================================================================================
-- AUTOMATIC SIGNUP / USER PROFILE CREATION TRIGGER
-- ====================================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  v_school_id UUID;
  v_school_code TEXT;
  v_role TEXT;
BEGIN
  -- Grab incoming metadata values
  v_role := COALESCE(new.raw_user_meta_data->>'role', 'parent');
  v_school_id := (new.raw_user_meta_data->>'school_id')::uuid;

  -- 1. Direct Registration: If role is principal and no school exists, create verified school automatically
  IF v_role = 'principal' AND v_school_id IS NULL THEN
    v_school_code := 'FGS-' || floor(random() * 900000 + 100000)::text;
    
    INSERT INTO public.schools (name, school_code, address, status)
    VALUES ('Future Generate School', v_school_code, 'Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204', 'verified')
    RETURNING id INTO v_school_id;

    -- Inject school_id back into auth.users metadata so that JWT incorporates it immediately
    new.raw_user_meta_data := jsonb_set(
      COALESCE(new.raw_user_meta_data, '{}'::jsonb), 
      '{school_id}', 
      to_jsonb(v_school_id::text)
    );
  END IF;

  -- 2. Create corresponding profile record linked to tenant school
  INSERT INTO public.profiles (id, school_id, role, full_name, email, phone, address, is_active)
  VALUES (
    new.id,
    v_school_id,
    v_role,
    COALESCE(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', 'User'),
    new.email,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'address',
    TRUE
  );

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on Auth Signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ====================================================================================
-- REALTIME REGISTRATION FOR ACTIVE WORKSPACE STORES
-- ====================================================================================
DO $$
BEGIN
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime;
  CALL public.add_table_to_realtime_once('public', 'schools');
  CALL public.add_table_to_realtime_once('public', 'profiles');
  CALL public.add_table_to_realtime_once('public', 'academic_sessions');
  CALL public.add_table_to_realtime_once('public', 'classes');
  CALL public.add_table_to_realtime_once('public', 'students');
  CALL public.add_table_to_realtime_once('public', 'functional_assignments');
  CALL public.add_table_to_realtime_once('public', 'fee_categories');
  CALL public.add_table_to_realtime_once('public', 'fee_types');
  CALL public.add_table_to_realtime_once('public', 'student_fee_structures');
  CALL public.add_table_to_realtime_once('public', 'previous_dues');
  CALL public.add_table_to_realtime_once('public', 'scholarships');
  CALL public.add_table_to_realtime_once('public', 'fees');
  CALL public.add_table_to_realtime_once('public', 'fee_installments');
  CALL public.add_table_to_realtime_once('public', 'timetables');
  CALL public.add_table_to_realtime_once('public', 'attendance');
  CALL public.add_table_to_realtime_once('public', 'homework');
  CALL public.add_table_to_realtime_once('public', 'homework_submissions');
  CALL public.add_table_to_realtime_once('public', 'exam_sheets');
  CALL public.add_table_to_realtime_once('public', 'results');
  CALL public.add_table_to_realtime_once('public', 'live_sessions');
  CALL public.add_table_to_realtime_once('public', 'complaints');
EXCEPTION WHEN OTHERS THEN
  CALL public.add_table_to_realtime_once('public', 'schools');
  CALL public.add_table_to_realtime_once('public', 'profiles');
  CALL public.add_table_to_realtime_once('public', 'academic_sessions');
  CALL public.add_table_to_realtime_once('public', 'classes');
  CALL public.add_table_to_realtime_once('public', 'students');
  CALL public.add_table_to_realtime_once('public', 'functional_assignments');
  CALL public.add_table_to_realtime_once('public', 'fee_categories');
  CALL public.add_table_to_realtime_once('public', 'fee_types');
  CALL public.add_table_to_realtime_once('public', 'student_fee_structures');
  CALL public.add_table_to_realtime_once('public', 'previous_dues');
  CALL public.add_table_to_realtime_once('public', 'scholarships');
  CALL public.add_table_to_realtime_once('public', 'fees');
  CALL public.add_table_to_realtime_once('public', 'fee_installments');
  CALL public.add_table_to_realtime_once('public', 'timetables');
  CALL public.add_table_to_realtime_once('public', 'attendance');
  CALL public.add_table_to_realtime_once('public', 'homework');
  CALL public.add_table_to_realtime_once('public', 'homework_submissions');
  CALL public.add_table_to_realtime_once('public', 'exam_sheets');
  CALL public.add_table_to_realtime_once('public', 'results');
  CALL public.add_table_to_realtime_once('public', 'live_sessions');
  CALL public.add_table_to_realtime_once('public', 'complaints');
END $$;


-- ============================================================
-- 02. FGS_CONSOLIDATED_UPDATES.sql
-- ============================================================

-- ====================================================================================
-- Future Generate School (F.G.S): ULTRA BACKEND CONSOLIDATED UPDATES
-- Includes: Student Tracking, Class Mgmt, Exam (50+), Fees (40+), Transport (20+), 
-- Library (20+), Lab (10+), AI Systems, and Communication.
-- ====================================================================================

-- 1. EXTENDED CLASS MANAGEMENT (Subject Groups)
CREATE TABLE IF NOT EXISTS subject_groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  group_name TEXT NOT NULL, -- e.g., 'Science', 'Commerce', 'Humanities'
  subjects TEXT[] NOT NULL, -- Array of subjects
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE classes ADD COLUMN IF NOT EXISTS subject_group_id UUID REFERENCES subject_groups(id);

-- 2. ADVANCED EXAM & RESULT (Board Results)
CREATE TABLE IF NOT EXISTS board_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  student_id UUID REFERENCES students(id) NOT NULL,
  board_name TEXT NOT NULL, -- e.g., 'CBSE', 'ICSE'
  exam_year INTEGER NOT NULL,
  roll_no TEXT NOT NULL,
  total_marks DECIMAL,
  percentage DECIMAL,
  grade TEXT,
  result_file_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, board_name, exam_year)
);

-- 3. ADVANCED FEES (Discounts)
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS discount_amount DECIMAL DEFAULT 0;
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS discount_reason TEXT;

-- 4. RE-VALIDATE CORE MODULES (Ensure all tables from previous steps exist)

-- [TRANSOPRT]
CREATE TABLE IF NOT EXISTS transport_routes (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, route_name TEXT NOT NULL, start_point TEXT, end_point TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS transport_stops (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, route_id UUID REFERENCES transport_routes(id) ON DELETE CASCADE, stop_name TEXT NOT NULL, arrival_time_morning TIME, arrival_time_evening TIME, monthly_fee DECIMAL DEFAULT 0, lat DECIMAL(10, 8), lng DECIMAL(11, 8), created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS transport_vehicles (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, vehicle_no TEXT NOT NULL, capacity INTEGER NOT NULL, model TEXT, gps_device_id TEXT, status TEXT DEFAULT 'Active', created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, vehicle_no));
CREATE TABLE IF NOT EXISTS transport_drivers (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, staff_id UUID REFERENCES profiles(id) NOT NULL, license_no TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(staff_id));
CREATE TABLE IF NOT EXISTS transport_assignments (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE CASCADE, route_id UUID REFERENCES transport_routes(id) ON DELETE CASCADE, driver_id UUID REFERENCES transport_drivers(id), created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(vehicle_id));
CREATE TABLE IF NOT EXISTS transport_gps_logs (vehicle_id UUID PRIMARY KEY REFERENCES transport_vehicles(id) ON DELETE CASCADE, school_id UUID REFERENCES schools(id) NOT NULL, lat DECIMAL(10, 8) NOT NULL, lng DECIMAL(11, 8) NOT NULL, speed DECIMAL, last_updated TIMESTAMPTZ DEFAULT NOW());

-- [LIBRARY]
CREATE TABLE IF NOT EXISTS books (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, title TEXT NOT NULL, author TEXT NOT NULL, isbn TEXT, category TEXT, total_copies INTEGER DEFAULT 1, available_copies INTEGER DEFAULT 1, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS book_copies (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, book_id UUID REFERENCES books(id) ON DELETE CASCADE, barcode TEXT NOT NULL, status TEXT DEFAULT 'Available', created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, barcode));
CREATE TABLE IF NOT EXISTS library_transactions (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, book_copy_id UUID REFERENCES book_copies(id) NOT NULL, student_id UUID REFERENCES students(id), teacher_id UUID REFERENCES profiles(id), issue_date DATE DEFAULT CURRENT_DATE, due_date DATE NOT NULL, return_date DATE, fine_amount DECIMAL DEFAULT 0, status TEXT DEFAULT 'Issued', created_at TIMESTAMPTZ DEFAULT NOW());

-- [LAB]
CREATE TABLE IF NOT EXISTS labs (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, lab_name TEXT NOT NULL, lab_type TEXT, capacity INTEGER, location TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, lab_name));
CREATE TABLE IF NOT EXISTS lab_inventory (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, lab_id UUID REFERENCES labs(id) ON DELETE CASCADE, item_name TEXT NOT NULL, total_quantity INTEGER DEFAULT 0, available_quantity INTEGER DEFAULT 0, status TEXT DEFAULT 'Functional', created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS lab_schedules (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, lab_id UUID REFERENCES labs(id) ON DELETE CASCADE, class_id UUID REFERENCES classes(id) NOT NULL, teacher_id UUID REFERENCES profiles(id) NOT NULL, subject TEXT NOT NULL, schedule_date DATE NOT NULL, start_time TIME NOT NULL, end_time TIME NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());

-- [HOSTEL]
CREATE TABLE IF NOT EXISTS hostels (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, hostel_name TEXT NOT NULL, hostel_type TEXT, warden_name TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, hostel_name));
CREATE TABLE IF NOT EXISTS hostel_rooms (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, hostel_id UUID REFERENCES hostels(id) ON DELETE CASCADE, room_no TEXT NOT NULL, capacity INTEGER NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(hostel_id, room_no));
CREATE TABLE IF NOT EXISTS hostel_enrollment (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, student_id UUID REFERENCES students(id) NOT NULL, hostel_id UUID REFERENCES hostels(id) NOT NULL, room_id UUID REFERENCES hostel_rooms(id) NOT NULL, status TEXT DEFAULT 'Active', created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(student_id));

-- [COMMUNICATION]
CREATE TABLE IF NOT EXISTS school_notices (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, target_audience TEXT NOT NULL, priority TEXT DEFAULT 'Normal', created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS notification_logs (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, type TEXT NOT NULL, message TEXT NOT NULL, status TEXT DEFAULT 'Sent', created_at TIMESTAMPTZ DEFAULT NOW());

-- [AI]
CREATE TABLE IF NOT EXISTS ai_student_insights (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, student_id UUID REFERENCES students(id) ON DELETE CASCADE, risk_level TEXT, dropout_probability DECIMAL, weak_subjects TEXT[], last_analyzed_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(student_id));
CREATE TABLE IF NOT EXISTS ai_chat_history (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL, user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL, message TEXT NOT NULL, response TEXT NOT NULL, moderation_status TEXT DEFAULT 'Normal', reported_to_principal BOOLEAN DEFAULT FALSE, role TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());

-- ENABLE RLS & POLICIES (Consolidated)
ALTER TABLE subject_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_history ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    -- SUBJECT GROUPS
    DROP POLICY IF EXISTS "Subject Groups Access" ON subject_groups;
    CREATE POLICY "Subject Groups Access" ON subject_groups FOR ALL USING (school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid);

    -- BOARD RESULTS
    DROP POLICY IF EXISTS "Board Results Access" ON board_results;
    CREATE POLICY "Board Results Access" ON board_results FOR ALL USING (school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid);

    -- AI HISTORY
    DROP POLICY IF EXISTS "AI History Access" ON ai_chat_history;
    CREATE POLICY "AI History Access" ON ai_chat_history FOR ALL 
    USING (user_id = auth.uid() OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid);

EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ENABLE REALTIME (Consolidated)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'subject_groups') THEN
    CALL public.add_table_to_realtime_once('public', 'subject_groups');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'board_results') THEN
    CALL public.add_table_to_realtime_once('public', 'board_results');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'ai_chat_history') THEN
    CALL public.add_table_to_realtime_once('public', 'ai_chat_history');
  END IF;
END $$;


-- ============================================================
-- 03. academic_assessments.sql
-- ============================================================

-- Create academic_assessments table
CREATE TABLE IF NOT EXISTS public.academic_assessments (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    school_id TEXT NOT NULL,
    session_id UUID,
    class_id TEXT NOT NULL,
    created_by TEXT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    assessment_type TEXT NOT NULL, -- 'Class Test' or 'Academic Exam'
    exam_category TEXT NOT NULL, -- 'Unit Test', 'Unit Test 1', 'Half Yearly', 'Unit Test 2', 'Final Year'
    date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    max_marks NUMERIC DEFAULT 100,
    passing_marks NUMERIC DEFAULT 33,
    is_online BOOLEAN DEFAULT false,
    is_published BOOLEAN DEFAULT false,
    results_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create assessment_results table
CREATE TABLE IF NOT EXISTS public.assessment_results (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    assessment_id UUID REFERENCES public.academic_assessments(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL,
    marks_obtained NUMERIC DEFAULT 0,
    grade TEXT,
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(assessment_id, student_id)
);

-- Enable RLS
ALTER TABLE public.academic_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;

-- Policies for academic_assessments
DROP POLICY IF EXISTS "Enable read access for all authenticated users on academic_assessments" ON public.academic_assessments;
CREATE POLICY "Enable read access for all authenticated users on academic_assessments"
    ON public.academic_assessments FOR SELECT
    TO authenticated USING (true);
DROP POLICY IF EXISTS "Enable insert access for authenticated users on academic_assessments" ON public.academic_assessments;

CREATE POLICY "Enable insert access for authenticated users on academic_assessments"
    ON public.academic_assessments FOR INSERT
    TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Enable update access for authenticated users on academic_assessments" ON public.academic_assessments;

CREATE POLICY "Enable update access for authenticated users on academic_assessments"
    ON public.academic_assessments FOR UPDATE
    TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Enable delete access for authenticated users on academic_assessments" ON public.academic_assessments;

CREATE POLICY "Enable delete access for authenticated users on academic_assessments"
    ON public.academic_assessments FOR DELETE
    TO authenticated USING (true);

-- Policies for assessment_results
DROP POLICY IF EXISTS "Enable read access for all authenticated users on assessment_results" ON public.assessment_results;
CREATE POLICY "Enable read access for all authenticated users on assessment_results"
    ON public.assessment_results FOR SELECT
    TO authenticated USING (true);
DROP POLICY IF EXISTS "Enable insert access for authenticated users on assessment_results" ON public.assessment_results;

CREATE POLICY "Enable insert access for authenticated users on assessment_results"
    ON public.assessment_results FOR INSERT
    TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Enable update access for authenticated users on assessment_results" ON public.assessment_results;

CREATE POLICY "Enable update access for authenticated users on assessment_results"
    ON public.assessment_results FOR UPDATE
    TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Enable delete access for authenticated users on assessment_results" ON public.assessment_results;

CREATE POLICY "Enable delete access for authenticated users on assessment_results"
    ON public.assessment_results FOR DELETE
    TO authenticated USING (true);

-- Enable Realtime
CALL public.add_table_to_realtime_once('public', 'academic_assessments');
CALL public.add_table_to_realtime_once('public', 'assessment_results');


-- ============================================================
-- 04. create_missing_tables.sql
-- ============================================================

-- 1. Create Holidays Table
CREATE TABLE IF NOT EXISTS public.holidays (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'all' CHECK (type IN ('students', 'all')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (school_id, date)
);

-- 2. Create Certificates Table
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  certificate_type TEXT NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  certificate_no TEXT UNIQUE NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Enable RLS
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for Holidays
DROP POLICY IF EXISTS "Holidays Security" ON public.holidays;
CREATE POLICY "Holidays Security" ON public.holidays FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 5. RLS Policies for Certificates
DROP POLICY IF EXISTS "Certificates Security" ON public.certificates;
CREATE POLICY "Certificates Security" ON public.certificates FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Reload Schema Cache
NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 05. fix_attendance_table.sql
-- ============================================================

-- =====================================================
-- FIX: Create student_attendance table and RLS policy
-- Run this in Supabase SQL Editor
-- =====================================================

-- Create student_attendance table if it doesn't exist
CREATE TABLE IF NOT EXISTS student_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  class_id UUID REFERENCES classes(id),
  student_id UUID REFERENCES students(id) NOT NULL,
  session_id UUID REFERENCES academic_sessions(id),
  date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'excused')),
  marked_by UUID REFERENCES profiles(id),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, date)
);

-- Enable RLS
ALTER TABLE student_attendance ENABLE ROW LEVEL SECURITY;

-- Create RLS Policy
DROP POLICY IF EXISTS "Attendance Security" ON student_attendance;
CREATE POLICY "Attendance Security" ON student_attendance FOR ALL
USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- Enable Realtime for student_attendance
CALL public.add_table_to_realtime_once('public', 'student_attendance');
-- Also add staff_attendance table for teacher attendance
CREATE TABLE IF NOT EXISTS staff_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  staff_id UUID REFERENCES profiles(id) NOT NULL,
  session_id UUID REFERENCES academic_sessions(id),
  date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'half_day')),
  marked_by UUID REFERENCES profiles(id),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(staff_id, date)
);

-- Enable RLS on staff_attendance
ALTER TABLE staff_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff Attendance Security" ON staff_attendance;
CREATE POLICY "Staff Attendance Security" ON staff_attendance FOR ALL
USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- Done!


-- ============================================================
-- 06. fix_homework_syllabus_schema.sql
-- ============================================================

-- =====================================================
-- Migration to fix Homework and Syllabus schema
-- Adds missing columns and tables required for homework assignment and copy checking
-- Run this in Supabase SQL Editor
-- =====================================================

-- 1. Create syllabus_chapters table if not exists
CREATE TABLE IF NOT EXISTS public.syllabus_chapters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
  subject TEXT NOT NULL,
  chapter_name TEXT NOT NULL,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Update homework table with missing columns
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS chapter_id UUID REFERENCES public.syllabus_chapters(id) ON DELETE SET NULL;
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS work_details JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS copy_check_finalized BOOLEAN DEFAULT FALSE;

-- 3. Update homework_submissions table with missing columns and updated status
ALTER TABLE public.homework_submissions ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE public.homework_submissions ADD COLUMN IF NOT EXISTS graded_at TIMESTAMPTZ;

-- 4. Update homework_submissions status check
DO $$
BEGIN
    ALTER TABLE public.homework_submissions DROP CONSTRAINT IF EXISTS homework_submissions_status_check;
EXCEPTION
    WHEN undefined_object THEN null;
END $$;

ALTER TABLE public.homework_submissions ADD CONSTRAINT homework_submissions_status_check 
  CHECK (status IN ('Pending', 'Checked', 'Resubmit', 'Unchecked', 'Incomplete'));

-- 5. Enable RLS and Policies for syllabus_chapters
ALTER TABLE public.syllabus_chapters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Syllabus Chapters Security" ON public.syllabus_chapters;
CREATE POLICY "Syllabus Chapters Security" ON public.syllabus_chapters FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Enable Realtime
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'syllabus_chapters') THEN
    CALL public.add_table_to_realtime_once('public', 'syllabus_chapters');
  END IF;
END $$;

-- 7. Reload Schema Cache
NOTIFY pgrst, 'reload schema';

-- Done!


-- ============================================================
-- 07. academic_process_monitor_setup.sql
-- ============================================================

-- Realtime and query support for the principal academic process monitor.

CREATE INDEX IF NOT EXISTS idx_homework_school_class_due
ON public.homework (school_id, class_id, due_date DESC);

CREATE INDEX IF NOT EXISTS idx_syllabus_chapters_school_class_subject
ON public.syllabus_chapters (school_id, class_id, subject);

CREATE INDEX IF NOT EXISTS idx_homework_submissions_school_homework_student
ON public.homework_submissions (school_id, homework_id, student_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'homework'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'homework');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'homework_submissions'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'homework_submissions');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'syllabus_chapters'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'syllabus_chapters');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 08. accountant_realtime_stats.sql
-- ============================================================

-- Realtime support and indexes for accountant collection metrics.
-- Run once in Supabase SQL Editor for an existing database.

CREATE INDEX IF NOT EXISTS idx_fees_school_created_status
ON public.fees (school_id, created_at DESC, status);

CREATE INDEX IF NOT EXISTS idx_fee_installments_school_status
ON public.fee_installments (school_id, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'fees'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'fees');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'fee_installments'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'fee_installments');
  END IF;
END $$;


-- ============================================================
-- 09. activate_realtime_core.sql
-- ============================================================

-- Future Generate School (F.G.S)
-- CORE REALTIME ACTIVATION MIGRATION (SAFE VERSION)
-- This script enables "Instant Updates" by safely checking if tables exist first.

-- 1. Student Attendance
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_attendance') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_attendance') THEN
      CALL public.add_table_to_realtime_once('public', 'student_attendance');
    END IF;
  END IF;
END $$;

-- 2. Fees
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'fees') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'fees') THEN
      CALL public.add_table_to_realtime_once('public', 'fees');
    END IF;
  END IF;
END $$;

-- 3. Homework
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'homework') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'homework') THEN
      CALL public.add_table_to_realtime_once('public', 'homework');
    END IF;
  END IF;
END $$;

-- 4. Timetables
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'timetables') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'timetables') THEN
      CALL public.add_table_to_realtime_once('public', 'timetables');
    END IF;
  END IF;
END $$;

-- 5. School Notices (Check both possible names)
DO $$ 
BEGIN
  -- Try 'school_notices'
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'school_notices') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'school_notices') THEN
      CALL public.add_table_to_realtime_once('public', 'school_notices');
    END IF;
  END IF;
  
  -- Also check for 'notices' just in case
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notices') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'notices') THEN
      CALL public.add_table_to_realtime_once('public', 'notices');
    END IF;
  END IF;
END $$;


-- ============================================================
-- 10. add_assistant_to_timetable.sql
-- ============================================================

-- Future Generate School (F.G.S)
-- Timetable Assistant & Conflict Management Migration

-- STEP 1: Run this block in the Supabase SQL Editor
-- ====================================================================================

-- 1. Add the missing assistant_id column
ALTER TABLE timetables ADD COLUMN IF NOT EXISTS assistant_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- 2. Add the Unique Constraint for Class Schedule (Enables Auto-Update/Replacement)
-- This ensures one class cannot have two different periods at the same time.
ALTER TABLE timetables DROP CONSTRAINT IF EXISTS unique_class_period;
ALTER TABLE timetables ADD CONSTRAINT unique_class_period UNIQUE (school_id, class_id, day_of_week, period_number);

-- 3. Add Teacher/Assistant Safety Constraints (Prevents Double-Booking)
-- Prevents a main teacher from being assigned to two classes at once.
ALTER TABLE timetables DROP CONSTRAINT IF EXISTS unique_teacher_period;
ALTER TABLE timetables ADD CONSTRAINT unique_teacher_period UNIQUE (school_id, teacher_id, day_of_week, period_number);

-- Prevents an assistant teacher from being assigned to two classes at once.
ALTER TABLE timetables DROP CONSTRAINT IF EXISTS unique_assistant_period;
ALTER TABLE timetables ADD CONSTRAINT unique_assistant_period UNIQUE (school_id, assistant_id, day_of_week, period_number);


-- STEP 2: Verification (Run this separately to confirm success)
-- ====================================================================================
-- SELECT column_name FROM information_schema.columns 
-- WHERE table_name = 'timetables' AND column_name = 'assistant_id';


-- ============================================================
-- 11. add_fee_breakout.sql
-- ============================================================

-- Add fee_breakout column to fees table
ALTER TABLE IF EXISTS public.fees ADD COLUMN IF NOT EXISTS fee_breakout JSONB;


-- ============================================================
-- 12. add_student_identity_columns.sql
-- ============================================================

-- Add identity and demographic fields used by the student admission form.
-- Safe to run more than once on an existing Supabase database.

ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_number TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS pen_number TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS caste_category TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS religion TEXT;


-- ============================================================
-- 13. add_transferred_student_status.sql
-- ============================================================

-- Allow transfer-out students to remain preserved in the students table.
-- Safe to run more than once on an existing Supabase database.

DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  WHERE nsp.nspname = 'public'
    AND rel.relname = 'students'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%status%'
  LIMIT 1;

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.students DROP CONSTRAINT %I', constraint_name);
  END IF;

  ALTER TABLE public.students
    ADD CONSTRAINT students_status_check
    CHECK (status IN ('active', 'graduated', 'left', 'failed', 'transferred'));
END $$;


-- ============================================================
-- 14. ai_chat_history_setup.sql
-- ============================================================

-- AI Chat History Table
CREATE TABLE IF NOT EXISTS public.ai_chat_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    message TEXT NOT NULL,
    response TEXT NOT NULL,
    moderation_status TEXT DEFAULT 'Normal',
    reported_to_principal BOOLEAN DEFAULT FALSE,
    role TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "AI History Security" ON public.ai_chat_history;
CREATE POLICY "AI History Security" ON public.ai_chat_history FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (user_id = auth.uid())
  OR (public.get_my_role() = 'principal' AND school_id = public.get_my_school_id())
);

-- Enable Realtime
CALL public.add_table_to_realtime_once('public', 'ai_chat_history');


-- ============================================================
-- 15. annual_fee_structure_update.sql
-- ============================================================

-- Annual fee structure update
-- Run this in Supabase SQL editor.
-- It stores:
--   Previous Year Due -> previous_dues.amount
--   Annual Fee -> student_fee_structures.annual_fee
--   Annual Bus Fee -> student_fee_structures.annual_bus_fee

ALTER TABLE student_fee_structures
  ADD COLUMN IF NOT EXISTS annual_fee DECIMAL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS annual_bus_fee DECIMAL DEFAULT 0;

-- Backfill annual columns from the legacy columns currently used by the app.
UPDATE student_fee_structures
SET
  annual_fee = COALESCE(annual_fee, monthly_fee, 0),
  annual_bus_fee = COALESCE(annual_bus_fee, bus_fee, 0);

-- Keep legacy and annual columns synced so old app code and new DB names both work.
CREATE OR REPLACE FUNCTION sync_student_annual_fee_columns()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.annual_fee := COALESCE(NEW.annual_fee, NEW.monthly_fee, 0);
    NEW.annual_bus_fee := COALESCE(NEW.annual_bus_fee, NEW.bus_fee, 0);
  ELSE
    IF NEW.monthly_fee IS DISTINCT FROM OLD.monthly_fee THEN
      NEW.annual_fee := COALESCE(NEW.monthly_fee, 0);
    ELSE
      NEW.annual_fee := COALESCE(NEW.annual_fee, OLD.annual_fee, NEW.monthly_fee, 0);
    END IF;

    IF NEW.bus_fee IS DISTINCT FROM OLD.bus_fee THEN
      NEW.annual_bus_fee := COALESCE(NEW.bus_fee, 0);
    ELSE
      NEW.annual_bus_fee := COALESCE(NEW.annual_bus_fee, OLD.annual_bus_fee, NEW.bus_fee, 0);
    END IF;
  END IF;

  NEW.monthly_fee := COALESCE(NEW.annual_fee, 0);
  NEW.bus_fee := COALESCE(NEW.annual_bus_fee, 0);
  NEW.practical_fee := COALESCE(NEW.practical_fee, 0);
  NEW.building_fee := COALESCE(NEW.building_fee, 0);
  NEW.electric_fee := COALESCE(NEW.electric_fee, 0);
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_student_annual_fee_columns ON student_fee_structures;
CREATE TRIGGER trg_sync_student_annual_fee_columns
BEFORE INSERT OR UPDATE ON student_fee_structures
FOR EACH ROW
EXECUTE FUNCTION sync_student_annual_fee_columns();

-- Helpful view for reports: Previous Year Due + Annual Fee + Annual Bus Fee.
CREATE OR REPLACE VIEW student_annual_fee_totals AS
SELECT
  sfs.school_id,
  sfs.student_id,
  COALESCE(pd.amount, 0) AS previous_year_due,
  COALESCE(sfs.annual_fee, sfs.monthly_fee, 0) AS annual_fee,
  COALESCE(sfs.annual_bus_fee, sfs.bus_fee, 0) AS annual_bus_fee,
  COALESCE(pd.amount, 0)
    + COALESCE(sfs.annual_fee, sfs.monthly_fee, 0)
    + COALESCE(sfs.annual_bus_fee, sfs.bus_fee, 0) AS total_annual_payable
FROM student_fee_structures sfs
LEFT JOIN previous_dues pd
  ON pd.student_id = sfs.student_id
 AND pd.school_id = sfs.school_id;

-- Ensure realtime is enabled for the two tables used by the fee total.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'student_fee_structures'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'student_fee_structures');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'previous_dues'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'previous_dues');
  END IF;
END $$;

-- Example per-student upsert query:
-- Replace values before running.
/*
WITH target AS (
  SELECT
    'SCHOOL_UUID_HERE'::uuid AS school_id,
    'STUDENT_UUID_HERE'::uuid AS student_id,
    0::decimal AS previous_year_due,
    0::decimal AS annual_fee,
    0::decimal AS annual_bus_fee
)
INSERT INTO previous_dues (school_id, student_id, amount, updated_at)
SELECT school_id, student_id, previous_year_due, NOW()
FROM target
ON CONFLICT (student_id)
DO UPDATE SET amount = EXCLUDED.amount, updated_at = NOW();

WITH target AS (
  SELECT
    'SCHOOL_UUID_HERE'::uuid AS school_id,
    'STUDENT_UUID_HERE'::uuid AS student_id,
    0::decimal AS annual_fee,
    0::decimal AS annual_bus_fee
)
INSERT INTO student_fee_structures (
  school_id,
  student_id,
  annual_fee,
  annual_bus_fee,
  monthly_fee,
  bus_fee,
  practical_fee,
  building_fee,
  electric_fee,
  updated_at
)
SELECT
  school_id,
  student_id,
  annual_fee,
  annual_bus_fee,
  annual_fee,
  annual_bus_fee,
  0,
  0,
  0,
  NOW()
FROM target
ON CONFLICT (student_id)
DO UPDATE SET
  annual_fee = EXCLUDED.annual_fee,
  annual_bus_fee = EXCLUDED.annual_bus_fee,
  monthly_fee = EXCLUDED.monthly_fee,
  bus_fee = EXCLUDED.bus_fee,
  practical_fee = 0,
  building_fee = 0,
  electric_fee = 0,
  updated_at = NOW();
*/


-- ============================================================
-- 16. enable_assistant_realtime.sql
-- ============================================================

-- Enable Realtime for Assistant Portal Tables
DO $$ 
BEGIN
  -- 1. Syllabus Chapters
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'syllabus_chapters') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'syllabus_chapters') THEN
      CALL public.add_table_to_realtime_once('public', 'syllabus_chapters');
    END IF;
  END IF;

  -- 2. Consolidated Results
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'consolidated_results') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'consolidated_results') THEN
      CALL public.add_table_to_realtime_once('public', 'consolidated_results');
    END IF;
  END IF;

  -- 3. Live Sessions (if not already added)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'live_sessions') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'live_sessions') THEN
      CALL public.add_table_to_realtime_once('public', 'live_sessions');
    END IF;
  END IF;
END $$;


-- ============================================================
-- 17. enable_realtime_sessions.sql
-- ============================================================

-- =====================================================
-- MIGRATION: Enable Realtime for academic_sessions
-- Run this in Supabase SQL Editor
-- =====================================================

-- Step 1: Enable Supabase Realtime on academic_sessions table
CALL public.add_table_to_realtime_once('public', 'academic_sessions');
-- Step 2: Verify Realtime is enabled
-- You can check in Supabase Dashboard > Database > Replication
-- The table should appear in the supabase_realtime publication

-- Step 3: Also ensure profiles table has avatar_url column (for photo upload feature)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Step 4: Ensure students table has id_card_photo_url column
ALTER TABLE students ADD COLUMN IF NOT EXISTS id_card_photo_url TEXT;

-- Step 5: Also ensure guardian fields exist
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_name TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_phone TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS dob DATE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS blood_group TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS admission_number TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS admission_date DATE;

-- Done! After running this, Sessions will update in realtime across the app.


-- ============================================================
-- 18. enhanced_attendance_migration.sql
-- ============================================================

-- =====================================================
-- Enhanced Attendance Migration
-- Run this in Supabase SQL Editor
-- =====================================================

-- 1. Add late_time and leave_reason columns
ALTER TABLE student_attendance ADD COLUMN IF NOT EXISTS late_time TIME;
ALTER TABLE student_attendance ADD COLUMN IF NOT EXISTS leave_reason TEXT;

-- 2. Update status constraint to include 'leave'
ALTER TABLE student_attendance DROP CONSTRAINT IF EXISTS student_attendance_status_check;
ALTER TABLE student_attendance ADD CONSTRAINT student_attendance_status_check
  CHECK (status IN ('present', 'absent', 'late', 'leave'));

-- 3. Auto-cleanup function: deletes records older than 7 days
CREATE OR REPLACE FUNCTION cleanup_old_attendance()
RETURNS void AS $$
BEGIN
  DELETE FROM student_attendance WHERE date < CURRENT_DATE - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Schedule via pg_cron (runs daily at midnight)
-- NOTE: Enable pg_cron extension in Supabase Dashboard > Extensions first, then run:
-- SELECT cron.schedule('cleanup-attendance', '0 0 * * *', 'SELECT cleanup_old_attendance()');

-- Done!


-- ============================================================
-- 19. fee_discount_setup.sql
-- ============================================================

-- Persistent student-level fee structure discounts.

ALTER TABLE IF EXISTS public.student_fee_structures
  ADD COLUMN IF NOT EXISTS discount_amount DECIMAL NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_reason TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'student_fee_structures_discount_nonnegative'
      AND conrelid = 'public.student_fee_structures'::regclass
  ) THEN
    ALTER TABLE public.student_fee_structures
      ADD CONSTRAINT student_fee_structures_discount_nonnegative CHECK (discount_amount >= 0);
  END IF;
END $$;


-- ============================================================
-- 20. fee_payment_approval_setup.sql
-- ============================================================

-- Fee payment approval workflow
-- Run this in Supabase SQL editor before using accountant payment verification.
--
-- Flow:
-- 1. Accountant inserts into fee_payment_approvals with status = pending.
-- 2. Principal/Admin verifies or rejects.
-- 3. Only verified requests are inserted into the real fees table by the app.

CREATE TABLE IF NOT EXISTS fee_payment_approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL CHECK (amount >= 0),
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'Online', 'Credit', 'Scholarship', 'Waiver')) NOT NULL,
  remarks TEXT,
  fee_breakout JSONB,
  requested_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  rejection_reason TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_payment_approvals_school_status
ON fee_payment_approvals (school_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fee_payment_approvals_student
ON fee_payment_approvals (student_id, created_at DESC);

CREATE OR REPLACE FUNCTION set_fee_payment_approval_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_fee_payment_approval_updated_at ON fee_payment_approvals;
CREATE TRIGGER trg_fee_payment_approval_updated_at
BEFORE UPDATE ON fee_payment_approvals
FOR EACH ROW
EXECUTE FUNCTION set_fee_payment_approval_updated_at();

ALTER TABLE fee_payment_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Fee Payment Approvals Tenant Policy" ON fee_payment_approvals;
CREATE POLICY "Fee Payment Approvals Tenant Policy"
ON fee_payment_approvals
FOR ALL
USING (school_id = public.get_my_school_id())
WITH CHECK (school_id = public.get_my_school_id());

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fee_payment_approvals'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'fee_payment_approvals');
  END IF;
END $$;

-- Optional audit/report query:
-- SELECT * FROM fee_payment_approvals
-- WHERE school_id = 'SCHOOL_UUID_HERE'
-- ORDER BY created_at DESC;


-- ============================================================
-- 21. fees_and_signatures_setup.sql
-- ============================================================

-- Future Generate School (F.G.S)
-- CONSOLIDATED FEES & SIGNATURES DATABASE SETUP (IDEMPOTENT VERSION)
-- This script ensures all fee tables, realtime, and Principal signature logic are correctly initialized.

-- 1. Ensure Profiles has Signature Column
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS signature TEXT;

-- 2. Fee Categories Table (If missing)
CREATE TABLE IF NOT EXISTS fee_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  category_name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Fee Types Table (If missing)
CREATE TABLE IF NOT EXISTS fee_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  amount DECIMAL NOT NULL,
  frequency TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Student Fee Structures Table
CREATE TABLE IF NOT EXISTS student_fee_structures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  monthly_fee DECIMAL DEFAULT 0,
  practical_fee DECIMAL DEFAULT 0,
  building_fee DECIMAL DEFAULT 0,
  electric_fee DECIMAL DEFAULT 0,
  bus_fee DECIMAL DEFAULT 0,
  discount_amount DECIMAL NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  discount_reason TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 5. Previous Dues Table
CREATE TABLE IF NOT EXISTS previous_dues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 6. Fees Table with Auto Receipt Generation
CREATE TABLE IF NOT EXISTS fees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  receipt_no TEXT UNIQUE,
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'Online', 'Credit', 'Scholarship', 'Waiver')),
  status TEXT DEFAULT 'paid' CHECK (status IN ('paid', 'pending', 'cancelled')),
  remarks TEXT,
  fee_breakout JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Fee Installments Table
CREATE TABLE IF NOT EXISTS fee_installments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  paid_amount DECIMAL DEFAULT 0,
  due_date DATE,
  status TEXT DEFAULT 'Unpaid' CHECK (status IN ('Paid', 'Unpaid', 'Partially Paid')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Receipt Number Sequence & Function
CREATE SEQUENCE IF NOT EXISTS receipt_no_seq;

CREATE OR REPLACE FUNCTION generate_receipt_no() 
RETURNS TRIGGER AS $$
DECLARE
  v_school_code TEXT;
BEGIN
  IF NEW.receipt_no IS NULL THEN
    SELECT school_code INTO v_school_code FROM schools WHERE id = NEW.school_id;
    NEW.receipt_no := COALESCE(v_school_code, 'FGS') || '-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('receipt_no_seq')::TEXT, 5, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 9. Trigger for Auto Receipt Number
DROP TRIGGER IF EXISTS trg_generate_receipt_no ON fees;
CREATE TRIGGER trg_generate_receipt_no
BEFORE INSERT ON fees
FOR EACH ROW
EXECUTE FUNCTION generate_receipt_no();

-- 10. Enable Realtime for all Fee Tables
DO $$ 
BEGIN
  -- Fees
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'fees') THEN
    CALL public.add_table_to_realtime_once('public', 'fees');
  END IF;
  
  -- Installments
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'fee_installments') THEN
    CALL public.add_table_to_realtime_once('public', 'fee_installments');
  END IF;

  -- Structures
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_fee_structures') THEN
    CALL public.add_table_to_realtime_once('public', 'student_fee_structures');
  END IF;

  -- Previous Dues
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'previous_dues') THEN
    CALL public.add_table_to_realtime_once('public', 'previous_dues');
  END IF;
END $$;

-- 11. Principal Signature Fetch Policy (Ensure public read for signatures on receipts)
DROP POLICY IF EXISTS "Public Profile Signatures" ON profiles;
CREATE POLICY "Public Profile Signatures" ON profiles
FOR SELECT USING (true); -- Allows anyone (especially for receipts) to read signature field

-- 12. Ensure Row Level Security is Enabled
ALTER TABLE fee_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE previous_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_installments ENABLE ROW LEVEL SECURITY;

-- 13. Basic Tenant Policies (Fixing already exists error)
DROP POLICY IF EXISTS "Fee Categories Tenant Policy" ON fee_categories;
CREATE POLICY "Fee Categories Tenant Policy" ON fee_categories FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Fee Types Tenant Policy" ON fee_types;
CREATE POLICY "Fee Types Tenant Policy" ON fee_types FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Student Fee Structures Tenant Policy" ON student_fee_structures;
CREATE POLICY "Student Fee Structures Tenant Policy" ON student_fee_structures FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Previous Dues Tenant Policy" ON previous_dues;
CREATE POLICY "Previous Dues Tenant Policy" ON previous_dues FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Fees Tenant Policy" ON fees;
CREATE POLICY "Fees Tenant Policy" ON fees FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Fee Installments Tenant Policy" ON fee_installments;
CREATE POLICY "Fee Installments Tenant Policy" ON fee_installments FOR ALL USING (school_id = public.get_my_school_id());


-- ============================================================
-- 22. fix_ai_history.sql
-- ============================================================

-- ==========================================================
-- HARXIT TECH AI: CHAT HISTORY & AUDIT SYSTEM
-- Purpose: Logs AI interactions for history and principal audit.
-- ==========================================================

-- 1. Create the AI Chat History table
CREATE TABLE IF NOT EXISTS public.ai_chat_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    message TEXT NOT NULL,
    response TEXT NOT NULL,
    moderation_status TEXT DEFAULT 'Normal',
    reported_to_principal BOOLEAN DEFAULT FALSE,
    role TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Performance Indexing
-- Optimizes history fetching (ordered by latest first)
CREATE INDEX IF NOT EXISTS idx_ai_history_user_id ON public.ai_chat_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_history_school_id ON public.ai_chat_history(school_id);

-- 3. Security (Row Level Security)
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users see their own history, Principals see their school's audit logs
DROP POLICY IF EXISTS "AI History Access Policy" ON public.ai_chat_history;
CREATE POLICY "AI History Access Policy" ON public.ai_chat_history FOR ALL 
USING (
  user_id = auth.uid() 
  OR (public.get_my_role() = 'principal' AND school_id = public.get_my_school_id())
  OR (public.get_my_role() = 'system_admin')
);

-- 4. Enable Realtime (For instant sync in the chat UI)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'ai_chat_history') THEN
    CALL public.add_table_to_realtime_once('public', 'ai_chat_history');
  END IF;
END $$;

-- 5. Final Notification
NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 23. fix_attendance_schema_v2.sql
-- ============================================================

-- =====================================================
-- Migration to fix student_attendance schema
-- Adds missing columns: check_in_time, late_time, leave_reason, method
-- Run this in Supabase SQL Editor
-- =====================================================

-- 1. Add missing columns to student_attendance
ALTER TABLE student_attendance ADD COLUMN IF NOT EXISTS check_in_time TIMESTAMPTZ;
ALTER TABLE student_attendance ADD COLUMN IF NOT EXISTS late_time TIME;
ALTER TABLE student_attendance ADD COLUMN IF NOT EXISTS leave_reason TEXT;
ALTER TABLE student_attendance ADD COLUMN IF NOT EXISTS method TEXT DEFAULT 'Manual';

-- 2. Update status constraint if it exists
-- The current constraint might be too restrictive
DO $$
BEGIN
    ALTER TABLE student_attendance DROP CONSTRAINT IF EXISTS student_attendance_status_check;
EXCEPTION
    WHEN undefined_object THEN null;
END $$;

ALTER TABLE student_attendance ADD CONSTRAINT student_attendance_status_check
  CHECK (status IN ('present', 'absent', 'late', 'leave', 'excused', 'Present', 'Absent', 'Late', 'Leave', 'Excused'));

-- 3. Ensure staff_attendance also has check_in_time
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS check_in_time TIMESTAMPTZ;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS check_out_time TIMESTAMPTZ;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS method TEXT DEFAULT 'Manual';

-- Done!


-- ============================================================
-- 24. fix_attendance_sync.sql
-- ============================================================

-- Future Generate School (F.G.S)
-- ATTENDANCE REAL-TIME & STATUS SYNC FIX
-- Run this in your Supabase SQL Editor to fix Principal Dashboard synchronization.

-- 1. Clean up existing records to lowercase for consistency
UPDATE student_attendance SET status = LOWER(status);

-- 2. Allow 'leave' status (previously it only allowed 'excused')
-- This matches the UI options and prevents "Check Constraint" errors.
ALTER TABLE student_attendance DROP CONSTRAINT IF EXISTS student_attendance_status_check;
ALTER TABLE student_attendance ADD CONSTRAINT student_attendance_status_check 
CHECK (status IN ('present', 'absent', 'late', 'leave', 'excused'));

-- 3. Activate Realtime for this table
-- This ensures the Principal's dashboard updates as soon as a teacher saves.
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_attendance') THEN
    CALL public.add_table_to_realtime_once('public', 'student_attendance');
  END IF;
END $$;


-- ============================================================
-- 25. fix_complaints_realtime.sql
-- ============================================================

-- Future Generate School (F.G.S)
-- COMPLAINTS REALTIME & STATUS FIX
-- Run this in your Supabase SQL Editor to make the Complaints section "Fully Working".

-- 1. Ensure the status CHECK constraint allows for future expansion if needed
-- Currently it allows 'pending' and 'resolved'. 
ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check;
ALTER TABLE complaints ADD CONSTRAINT complaints_status_check 
CHECK (status IN ('pending', 'resolved', 'open', 'in-progress', 'closed'));

-- 2. Activate Realtime for Complaints
-- This ensures the Principal sees new complaints as soon as a Parent posts them.
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'complaints') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'complaints') THEN
      CALL public.add_table_to_realtime_once('public', 'complaints');
    END IF;
  END IF;
END $$;


-- ============================================================
-- 26. fix_notices_schema.sql
-- ============================================================

-- Future Generate School (F.G.S)
-- MASTER NOTICE BOARD SETUP & FIX
-- This script creates the table if missing AND adds all necessary columns.

-- 1. Create the base table if it doesn't exist
CREATE TABLE IF NOT EXISTS school_notices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES schools(id) NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    target_audience TEXT NOT NULL DEFAULT 'All',
    priority TEXT DEFAULT 'Normal',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Add extended columns (Class targeting & Author tracking)
ALTER TABLE school_notices ADD COLUMN IF NOT EXISTS target_class_id UUID REFERENCES classes(id) ON DELETE CASCADE;
ALTER TABLE school_notices ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- 3. Enable Security (RLS)
ALTER TABLE school_notices ENABLE ROW LEVEL SECURITY;

-- 4. Create Security Policies
-- Everyone in the school can view notices
DROP POLICY IF EXISTS "School Notices View Policy" ON school_notices;
CREATE POLICY "School Notices View Policy" ON school_notices FOR SELECT
USING (
  school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
);

-- Only Principals and System Admins can manage (Insert/Update/Delete)
DROP POLICY IF EXISTS "School Notices Admin Policy" ON school_notices;
CREATE POLICY "School Notices Admin Policy" ON school_notices FOR ALL
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('principal', 'system_admin')
);

-- 5. Enable Realtime (Broadcast updates instantly)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'school_notices') THEN
    CALL public.add_table_to_realtime_once('public', 'school_notices');
  END IF;
END $$;


-- ============================================================
-- 27. fix_student_history.sql
-- ============================================================

-- ==========================================================
-- F.G.S: STUDENT HISTORY & TRACKING SYSTEM
-- Purpose: Logs important life-cycle events for students.
-- ==========================================================

-- 1. Create the Student History table
CREATE TABLE IF NOT EXISTS public.student_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
    student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
    event_type TEXT NOT NULL, -- e.g., 'Promotion', 'Transfer', 'Admission', 'Left'
    event_date DATE DEFAULT CURRENT_DATE,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Performance Indexing
CREATE INDEX IF NOT EXISTS idx_student_history_student_id ON public.student_history(student_id);
CREATE INDEX IF NOT EXISTS idx_student_history_school_id ON public.student_history(school_id);

-- 3. Security (Row Level Security)
ALTER TABLE public.student_history ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Student History Access Policy" ON public.student_history;
CREATE POLICY "Student History Access Policy" ON public.student_history FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR school_id = public.get_my_school_id()
);

-- 4. Enable Realtime
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_history') THEN
    CALL public.add_table_to_realtime_once('public', 'student_history');
  END IF;
END $$;

-- 5. Final Notification
NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 28. fix_tests_results_workflow.sql
-- ============================================================

-- Repair and harden the Class Test -> Grading -> Parent Results workflow.
-- Run once in the Supabase SQL Editor for an existing database.

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS exam_category TEXT;

ALTER TABLE public.academic_assessments
ALTER COLUMN exam_category SET DEFAULT 'Class Test';

UPDATE public.academic_assessments
SET exam_category = CASE
  WHEN assessment_type IN ('Test', 'Class Test') THEN 'Class Test'
  ELSE COALESCE(NULLIF(assessment_type, ''), 'Academic Exam')
END
WHERE exam_category IS NULL OR exam_category = '';

ALTER TABLE public.academic_assessments
ALTER COLUMN exam_category SET NOT NULL;

ALTER TABLE public.academic_assessments
DROP CONSTRAINT IF EXISTS academic_assessments_exam_category_check;

ALTER TABLE public.academic_assessments
ADD CONSTRAINT academic_assessments_exam_category_check
CHECK (exam_category IN ('Class Test', 'Unit Test', 'Unit Test 1', 'Quarterly', 'Half Yearly', 'Unit Test 2', 'Final Year', 'Final', 'Academic Exam'));

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS chapter_id UUID REFERENCES public.syllabus_chapters(id) ON DELETE SET NULL;

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS results_published BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.assessment_results
ADD COLUMN IF NOT EXISTS school_id TEXT;

ALTER TABLE public.assessment_results
ADD COLUMN IF NOT EXISTS teacher_id TEXT;

UPDATE public.assessment_results AS result
SET school_id = assessment.school_id
FROM public.academic_assessments AS assessment
WHERE result.assessment_id = assessment.id
  AND result.school_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_assessment_results_assessment_student
ON public.assessment_results (assessment_id, student_id);

CREATE INDEX IF NOT EXISTS idx_academic_assessments_school_class_type_date
ON public.academic_assessments (school_id, class_id, assessment_type, date DESC);

CREATE INDEX IF NOT EXISTS idx_academic_assessments_chapter
ON public.academic_assessments (chapter_id);

CREATE INDEX IF NOT EXISTS idx_assessment_results_school_student
ON public.assessment_results (school_id, student_id);

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 29. homework_direct_grading.sql
-- ============================================================

-- Teacher-led homework checking: students do not upload submissions.
-- Run this once in the Supabase SQL editor for an existing database.

ALTER TABLE public.homework_submissions
ADD COLUMN IF NOT EXISTS grade TEXT;

ALTER TABLE public.homework_submissions
ADD COLUMN IF NOT EXISTS teacher_feedback TEXT;

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 30. marksheet_principal_verification.sql
-- ============================================================

-- Marksheet principal verification workflow
-- Teacher marksheets are saved as pending first. Students/parents should only see
-- records after the principal final-issues them.

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'issued'
CHECK (approval_status IN ('pending', 'issued', 'rejected'));

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

UPDATE public.certificates
SET
  approval_status = COALESCE(approval_status, 'issued'),
  issued_at = COALESCE(issued_at, created_at)
WHERE approval_status IS NULL OR issued_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_certificates_school_approval
ON public.certificates (school_id, approval_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_student_approval
ON public.certificates (student_id, approval_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_teacher_approval
ON public.certificates (teacher_id, approval_status, created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'certificates'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'certificates');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 31. notifications_push_setup.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_token TEXT NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'android',
  device_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, device_token)
);

CREATE INDEX IF NOT EXISTS idx_user_push_tokens_user_id
  ON public.user_push_tokens(user_id);

CREATE INDEX IF NOT EXISTS idx_user_push_tokens_active
  ON public.user_push_tokens(is_active)
  WHERE is_active = TRUE;

ALTER TABLE public.user_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own push tokens" ON public.user_push_tokens;
CREATE POLICY "Users can view own push tokens"
  ON public.user_push_tokens
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove own push tokens" ON public.user_push_tokens;
CREATE POLICY "Users can remove own push tokens"
  ON public.user_push_tokens
  FOR DELETE
  USING (auth.uid() = user_id);


-- ============================================================
-- 32. preserved_student_history_indexes.sql
-- ============================================================

-- Fast session-wise preserved-student history lookups.
-- Run once in Supabase SQL Editor for an existing database.

CREATE INDEX IF NOT EXISTS idx_students_school_status_session_class
ON public.students (school_id, status, session_id, class_id);

CREATE INDEX IF NOT EXISTS idx_fees_student_created
ON public.fees (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fee_installments_student_due
ON public.fee_installments (student_id, due_date DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_student_issue
ON public.certificates (student_id, issue_date DESC);

CREATE INDEX IF NOT EXISTS idx_homework_submissions_student_homework
ON public.homework_submissions (student_id, homework_id);

CREATE INDEX IF NOT EXISTS idx_assessment_results_student_assessment
ON public.assessment_results (student_id, assessment_id);

CREATE INDEX IF NOT EXISTS idx_results_student_exam
ON public.results (student_id, exam_id);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date
ON public.attendance (student_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_student_history_student_event
ON public.student_history (student_id, event_date DESC);


-- ============================================================
-- 33. profile_targeted_notifications.sql
-- ============================================================

-- Profile-targeted, realtime notification system for all portal roles.
-- Run once in the Supabase SQL editor after the core schema migrations.

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('critical', 'warning', 'normal', 'info')),
  link TEXT,
  entity_type TEXT,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS entity_type TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS entity_id TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
ALTER TABLE public.notifications ALTER COLUMN is_read SET DEFAULT FALSE;
ALTER TABLE public.notifications ALTER COLUMN created_at SET DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_school_type
  ON public.notifications(school_id, type, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe
  ON public.notifications(dedupe_key)
  WHERE dedupe_key IS NOT NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.notifications', policy_row.policyname);
  END LOOP;
END $$;
DROP POLICY IF EXISTS "Profiles read own notifications" ON public.notifications;

CREATE POLICY "Profiles read own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Profiles update own notifications" ON public.notifications;
CREATE POLICY "Profiles update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Profiles delete own notifications" ON public.notifications;
CREATE POLICY "Profiles delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Profiles create own personal notifications" ON public.notifications;
CREATE POLICY "Profiles create own personal notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (auth.uid() = user_id AND actor_id IS NULL);

CREATE OR REPLACE FUNCTION public.notification_link(p_type TEXT, p_role TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_type = 'student_attendance' THEN CASE WHEN p_role = 'parent' THEN '/parent/attendance' ELSE '/principal/attendance-summary' END
    WHEN p_type = 'staff_attendance' THEN CASE WHEN p_role = 'principal' THEN '/principal/attendance/teachers' WHEN p_role IN ('teacher','assistant','accountant') THEN '/' || p_role || '/my-duty' ELSE '/notifications' END
    WHEN p_type IN ('homework', 'copy_check') THEN CASE
      WHEN p_role = 'parent' THEN '/parent/homework'
      WHEN p_role = 'principal' THEN '/principal/homework'
      WHEN p_role = 'assistant' THEN '/assistant/homework'
      ELSE '/teacher/homework' END
    WHEN p_type IN ('exam', 'test') THEN CASE
      WHEN p_role = 'parent' THEN '/parent/exams'
      WHEN p_role = 'teacher' THEN '/teacher/tests'
      ELSE '/principal/exams' END
    WHEN p_type = 'result' THEN CASE WHEN p_role = 'parent' THEN '/parent/results' WHEN p_role = 'teacher' THEN '/teacher/tests' ELSE '/principal/results' END
    WHEN p_type IN ('certificate', 'marksheet') THEN CASE WHEN p_role = 'parent' THEN '/parent/certificates' WHEN p_role = 'teacher' THEN '/teacher/certification' ELSE '/principal/certification' END
    WHEN p_type = 'notice' THEN CASE WHEN p_role = 'principal' THEN '/principal/communication' WHEN p_role IN ('teacher','assistant','accountant','parent') THEN '/' || p_role || '/notices' ELSE '/notifications' END
    WHEN p_type = 'complaint' THEN CASE WHEN p_role IN ('principal','teacher','assistant','parent') THEN '/' || p_role || '/complaints' ELSE '/notifications' END
    WHEN p_type = 'holiday' THEN CASE WHEN p_role = 'principal' THEN '/principal/holidays' WHEN p_role IN ('teacher','assistant','accountant','parent') THEN '/' || p_role || '/notices' ELSE '/notifications' END
    WHEN p_type IN ('fees', 'fee_verification') THEN CASE WHEN p_role = 'parent' THEN '/parent/fees' WHEN p_role = 'accountant' THEN '/accountant/fees' ELSE '/principal/fees' END
    ELSE '/notifications'
  END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_profile_notification(
  p_user_id UUID,
  p_school_id UUID,
  p_actor_id UUID,
  p_title TEXT,
  p_message TEXT,
  p_type TEXT,
  p_priority TEXT DEFAULT 'normal',
  p_entity_type TEXT DEFAULT NULL,
  p_entity_id TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_dedupe_key TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient_role TEXT;
BEGIN
  IF p_user_id IS NULL OR (p_actor_id IS NOT NULL AND p_user_id = p_actor_id) THEN RETURN; END IF;
  SELECT role INTO recipient_role
  FROM public.profiles
  WHERE id = p_user_id
    AND is_active = TRUE
    AND (role = 'system_admin' OR p_school_id IS NULL OR school_id = p_school_id);
  IF recipient_role IS NULL THEN RETURN; END IF;

  INSERT INTO public.notifications (
    school_id, user_id, actor_id, role, title, message, type, priority,
    link, entity_type, entity_id, metadata, dedupe_key
  ) VALUES (
    p_school_id, p_user_id, p_actor_id, recipient_role, p_title, p_message, p_type,
    CASE WHEN p_priority IN ('critical', 'warning', 'normal', 'info') THEN p_priority ELSE 'normal' END,
    public.notification_link(p_type, recipient_role), p_entity_type, p_entity_id,
    COALESCE(p_metadata, '{}'::jsonb), p_dedupe_key
  )
  ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_system_admins(
  p_school_id UUID, p_title TEXT, p_message TEXT, p_entity_type TEXT, p_entity_id TEXT, p_dedupe_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient RECORD;
BEGIN
  FOR recipient IN SELECT id FROM public.profiles WHERE role = 'system_admin' AND is_active = TRUE
  LOOP
    PERFORM public.enqueue_profile_notification(recipient.id, p_school_id, NULL, p_title, p_message, 'system_alert', 'warning',
      p_entity_type, p_entity_id, '{}'::jsonb, p_dedupe_prefix || ':' || recipient.id::text);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_school_roles(
  p_school_id UUID, p_roles TEXT[], p_actor_id UUID, p_title TEXT, p_message TEXT,
  p_type TEXT, p_priority TEXT, p_entity_type TEXT, p_entity_id TEXT, p_dedupe_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient RECORD;
BEGIN
  FOR recipient IN SELECT id FROM public.profiles WHERE school_id = p_school_id AND is_active = TRUE AND role = ANY(p_roles)
  LOOP
    PERFORM public.enqueue_profile_notification(recipient.id, p_school_id, p_actor_id, p_title, p_message, p_type, p_priority,
      p_entity_type, p_entity_id, '{}'::jsonb, p_dedupe_prefix || ':' || recipient.id::text);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_class_profiles(
  p_school_id UUID, p_class_id UUID, p_actor_id UUID, p_title TEXT, p_message TEXT,
  p_type TEXT, p_priority TEXT, p_entity_type TEXT, p_entity_id TEXT, p_dedupe_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient RECORD;
BEGIN
  FOR recipient IN
    SELECT DISTINCT profile_id AS id FROM public.students
    WHERE school_id = p_school_id AND class_id = p_class_id AND profile_id IS NOT NULL
    UNION
    SELECT class_teacher_id AS id FROM public.classes
    WHERE id = p_class_id AND school_id = p_school_id AND class_teacher_id IS NOT NULL
    UNION
    SELECT teacher_id AS id FROM public.functional_assignments
    WHERE school_id = p_school_id AND target_id = p_class_id AND role_type = 'assistant'
  LOOP
    PERFORM public.enqueue_profile_notification(recipient.id, p_school_id, p_actor_id, p_title, p_message, p_type, p_priority,
      p_entity_type, p_entity_id, '{}'::jsonb, p_dedupe_prefix || ':' || recipient.id::text);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.dispatch_portal_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  payload JSONB := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  old_payload JSONB := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
  school UUID;
  actor UUID;
  entity TEXT;
  student UUID;
  class UUID;
  profile UUID;
  teacher UUID;
  related RECORD;
  event_key TEXT;
  title TEXT;
  message TEXT;
  kind TEXT;
  priority TEXT := 'normal';
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  school := NULLIF(payload->>'school_id', '')::uuid;
  actor := COALESCE(NULLIF(payload->>'created_by', '')::uuid, NULLIF(payload->>'teacher_id', '')::uuid, NULLIF(payload->>'marked_by', '')::uuid, auth.uid());
  entity := payload->>'id';
  event_key := TG_TABLE_NAME || ':' || entity || ':' || TG_OP || ':' || COALESCE(payload->>'status', payload->>'approval_status', 'saved');

  IF TG_TABLE_NAME = 'schools' THEN
    school := NULLIF(payload->>'id', '')::uuid;
    kind := 'system_alert'; title := 'School account update';
    message := COALESCE(payload->>'name', 'School') || ' • Status ' || COALESCE(payload->>'status', 'updated');
    PERFORM public.notify_system_admins(school, title, message, TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME IN ('student_attendance', 'attendance') THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id INTO profile, class FROM public.students WHERE id = student;
    kind := 'student_attendance'; title := 'Attendance updated';
    message := 'Attendance for ' || COALESCE(payload->>'date', 'today') || ' is ' || COALESCE(payload->>'status', 'updated') || '.';
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, CASE WHEN lower(payload->>'status') IN ('absent','late') THEN 'warning' ELSE 'info' END, TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    IF lower(COALESCE(payload->>'status', '')) IN ('absent', 'late') THEN
      PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'warning', TG_TABLE_NAME, entity, event_key || ':admin');
    END IF;

  ELSIF TG_TABLE_NAME = 'staff_attendance' THEN
    profile := NULLIF(payload->>'staff_id', '')::uuid;
    kind := 'staff_attendance'; title := 'Staff attendance updated';
    message := 'Your duty attendance for ' || COALESCE(payload->>'date', 'today') || ' is ' || COALESCE(payload->>'status', 'updated') || '.';
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'info', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'info', TG_TABLE_NAME, entity, event_key || ':admin');

  ELSIF TG_TABLE_NAME = 'homework' THEN
    class := NULLIF(payload->>'class_id', '')::uuid; kind := 'homework'; title := 'Homework assigned';
    message := COALESCE(payload->>'title', 'Homework') || ' • ' || COALESCE(payload->>'subject', 'Subject') || ' • Due ' || COALESCE(payload->>'due_date', 'soon');
    PERFORM public.notify_class_profiles(school, class, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME = 'homework_submissions' THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT s.profile_id, h.class_id, h.teacher_id INTO profile, class, teacher
    FROM public.students s LEFT JOIN public.homework h ON h.id = NULLIF(payload->>'homework_id', '')::uuid WHERE s.id = student;
    kind := 'copy_check'; title := 'Copy check updated';
    message := COALESCE(payload->>'status', 'Updated') || ' • Grade ' || COALESCE(payload->>'grade', 'pending');
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    PERFORM public.enqueue_profile_notification(teacher, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':teacher:' || teacher);

  ELSIF TG_TABLE_NAME IN ('exam_sheets', 'academic_assessments') THEN
    class := NULLIF(payload->>'class_id', '')::uuid;
    kind := CASE WHEN COALESCE(payload->>'assessment_type', '') ILIKE '%test%' THEN 'test' ELSE 'exam' END;
    title := CASE WHEN kind = 'test' THEN 'Test update' ELSE 'Exam update' END;
    message := COALESCE(payload->>'title', payload->>'exam_category', 'Assessment') || ' • ' || COALESCE(payload->>'subject', 'Subject') || ' • ' || COALESCE(payload->>'date', payload->>'exam_date', 'Schedule updated');
    PERFORM public.notify_class_profiles(school, class, actor, title, message, kind, CASE WHEN kind = 'exam' THEN 'warning' ELSE 'normal' END, TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME IN ('assessment_results', 'results') THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id, school_id INTO profile, class, school FROM public.students WHERE id = student;
    kind := 'result'; title := 'Result updated';
    message := 'Marks: ' || COALESCE(payload->>'marks_obtained', payload->>'marks', 'updated') || COALESCE(' • Grade ' || NULLIF(payload->>'grade', ''), '');
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);

  ELSIF TG_TABLE_NAME = 'certificates' THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id INTO profile, class FROM public.students WHERE id = student;
    kind := CASE WHEN COALESCE(payload->>'certificate_type', payload->>'type', '') ILIKE '%marksheet%' THEN 'marksheet' ELSE 'certificate' END;
    title := CASE WHEN kind = 'marksheet' THEN 'Marksheet updated' ELSE 'Certificate updated' END;
    message := COALESCE(payload->>'title', payload->>'certificate_type', 'Document') || ' is ' || COALESCE(payload->>'approval_status', payload->>'status', 'available') || '.';
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);

  ELSIF TG_TABLE_NAME = 'school_notices' THEN
    kind := 'notice'; title := COALESCE(payload->>'title', 'New notice'); message := COALESCE(payload->>'content', payload->>'message', 'A new notice is available.');
    profile := COALESCE(NULLIF(payload->>'target_profile_id', '')::uuid, NULLIF(payload->>'recipient_id', '')::uuid);
    class := COALESCE(NULLIF(payload->>'class_id', '')::uuid, NULLIF(payload->>'target_class_id', '')::uuid);
    IF profile IS NOT NULL THEN
      PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    ELSIF class IS NOT NULL THEN
      PERFORM public.notify_class_profiles(school, class, actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    ELSIF lower(COALESCE(payload->>'target_audience', payload->>'audience', 'all')) IN ('student','students','parent','parents') THEN
      PERFORM public.notify_school_roles(school, ARRAY['parent'], actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    ELSIF lower(COALESCE(payload->>'target_audience', payload->>'audience', 'all')) = 'staff' THEN
      PERFORM public.notify_school_roles(school, ARRAY['principal','teacher','assistant','accountant','warden','driver','conductor'], actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    ELSE
      PERFORM public.notify_school_roles(school, ARRAY['principal','teacher','assistant','accountant','parent','warden','driver','conductor'], actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    END IF;

  ELSIF TG_TABLE_NAME = 'complaints' THEN
    kind := 'complaint'; title := 'Complaint ' || COALESCE(payload->>'status', 'received'); message := COALESCE(payload->>'subject', payload->>'title', 'Complaint') || ' has been updated.';
    profile := NULLIF(payload->>'profile_id', '')::uuid;
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    profile := NULLIF(payload->>'target_id', '')::uuid;
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':target:' || profile);
    PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, event_key || ':admin');

  ELSIF TG_TABLE_NAME = 'holidays' THEN
    kind := 'holiday'; title := COALESCE(payload->>'title', 'Holiday update'); message := COALESCE(payload->>'date', '') || ' • ' || COALESCE(payload->>'description', 'School holiday calendar updated.');
    PERFORM public.notify_school_roles(school, ARRAY['principal','teacher','assistant','accountant','parent','warden','driver','conductor'], actor, title, message, kind, 'info', TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME IN ('fees', 'fee_installments', 'previous_dues') THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id INTO profile, class FROM public.students WHERE id = student;
    kind := 'fees'; title := 'Fee account updated'; message := 'Amount ₹' || COALESCE(payload->>'amount', '0') || ' • Status ' || COALESCE(payload->>'status', 'updated');
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, CASE WHEN lower(COALESCE(payload->>'status','')) IN ('pending','overdue') THEN 'warning' ELSE 'normal' END, TG_TABLE_NAME, entity, payload, event_key || ':' || profile);

  ELSIF TG_TABLE_NAME = 'fee_payment_approvals' THEN
    kind := 'fee_verification'; title := 'Fee payment verification'; message := 'Payment ₹' || COALESCE(payload->>'amount', '0') || ' is ' || COALESCE(payload->>'status', 'pending') || '.';
    IF lower(COALESCE(payload->>'status', 'pending')) = 'pending' THEN
      PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'warning', TG_TABLE_NAME, entity, event_key || ':admin');
    ELSE
      profile := COALESCE(NULLIF(payload->>'requested_by', '')::uuid, NULLIF(payload->>'created_by', '')::uuid);
      PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    END IF;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Notification dispatch failed for %.%: %', TG_TABLE_NAME, entity, SQLERRM;
  RETURN NEW;
END;
$$;

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'schools','student_attendance','attendance','staff_attendance','homework','homework_submissions',
    'exam_sheets','academic_assessments','assessment_results','results','certificates',
    'school_notices','complaints','holidays','fees','fee_installments','previous_dues','fee_payment_approvals'
  ]
  LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS portal_notification_dispatch ON public.%I', table_name);
      EXECUTE format('CREATE TRIGGER portal_notification_dispatch AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.dispatch_portal_notification()', table_name);
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'notifications');
  END IF;
END $$;

ALTER TABLE public.notifications REPLICA IDENTITY FULL;
NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 34. staff_attendance_migration.sql
-- ============================================================

-- =====================================================
-- Staff Attendance Enhancement Migration
-- Run this in Supabase SQL Editor
-- =====================================================

-- Add check_in_time, check_out_time, leave_reason to staff_attendance
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS check_in_time TIME;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS check_out_time TIME;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS leave_reason TEXT;

-- Update status constraint to include 'Late' and 'Leave'
ALTER TABLE staff_attendance DROP CONSTRAINT IF EXISTS staff_attendance_status_check;
ALTER TABLE staff_attendance ADD CONSTRAINT staff_attendance_status_check
  CHECK (status IN ('Present', 'Absent', 'Late', 'Leave', 'Half_Day'));

-- Add UNIQUE constraint for upsert to work
ALTER TABLE staff_attendance DROP CONSTRAINT IF EXISTS staff_attendance_staff_id_date_key;
ALTER TABLE staff_attendance ADD CONSTRAINT staff_attendance_staff_id_date_key UNIQUE (staff_id, date);

-- Enable Realtime
CALL public.add_table_to_realtime_once('public', 'staff_attendance');


-- ============================================================
-- 35. staff_attendance_realtime_late_fix.sql
-- ============================================================

-- Staff attendance realtime persistence + late cutoff support
-- Run this in Supabase SQL editor if the production database has not received these columns yet.

ALTER TABLE schools ADD COLUMN IF NOT EXISTS staff_late_time TIME DEFAULT '08:00:00';

ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS check_in_time TIME;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS check_out_time TIME;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS late_time TIME;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS leave_reason TEXT;
ALTER TABLE staff_attendance ADD COLUMN IF NOT EXISTS method TEXT DEFAULT 'QR';

UPDATE staff_attendance
SET status = LOWER(status)
WHERE status IN ('Present', 'Absent', 'Late', 'Leave');

ALTER TABLE staff_attendance DROP CONSTRAINT IF EXISTS staff_attendance_status_check;
ALTER TABLE staff_attendance ADD CONSTRAINT staff_attendance_status_check
  CHECK (status IN ('Present', 'Absent', 'Late', 'Leave', 'Half_Day', 'present', 'absent', 'late', 'leave', 'half_day'));

ALTER TABLE staff_attendance DROP CONSTRAINT IF EXISTS staff_attendance_staff_id_date_key;
ALTER TABLE staff_attendance ADD CONSTRAINT staff_attendance_staff_id_date_key UNIQUE (staff_id, date);

-- Keep complete old/new row data available to realtime subscribers on updates/deletes.
ALTER TABLE staff_attendance REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'staff_attendance'
  ) THEN
    CALL public.add_table_to_realtime_once('public', 'staff_attendance');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 36. targeted_complaints_routing.sql
-- ============================================================

-- Targeted complaints routing
-- Run this in Supabase SQL editor if your complaints table is missing target routing columns.
--
-- Routing:
--   Principal complaint -> target_role = 'principal', target_id = principal profile id
--   Teacher complaint -> target_role = 'teacher', target_id = selected timetable teacher profile id

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS target_role TEXT DEFAULT 'principal',
  ADD COLUMN IF NOT EXISTS target_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

UPDATE complaints
SET target_role = COALESCE(target_role, 'principal')
WHERE target_role IS NULL;

CREATE INDEX IF NOT EXISTS idx_complaints_school_target
ON complaints (school_id, target_role, target_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_complaints_profile
ON complaints (school_id, profile_id, created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'complaints') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'complaints'
    ) THEN
      CALL public.add_table_to_realtime_once('public', 'complaints');
    END IF;
  END IF;
END $$;

-- Useful checks:
-- Principal inbox:
-- SELECT * FROM complaints WHERE school_id = 'SCHOOL_UUID' AND target_role = 'principal';
--
-- Teacher inbox:
-- SELECT * FROM complaints WHERE school_id = 'SCHOOL_UUID' AND target_id = 'TEACHER_PROFILE_UUID';


-- ============================================================
-- 37. teacher_delete_restrictions.sql
-- ============================================================

-- Teachers may create and update academic records, but cannot delete them.
-- Restrictive policies are combined with the existing tenant access policies.

DROP POLICY IF EXISTS "Privileged student deletes only" ON public.students;
CREATE POLICY "Privileged student deletes only"
ON public.students AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged homework deletes only" ON public.homework;
CREATE POLICY "Privileged homework deletes only"
ON public.homework AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged submission deletes only" ON public.homework_submissions;
CREATE POLICY "Privileged submission deletes only"
ON public.homework_submissions AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged syllabus deletes only" ON public.syllabus_chapters;
CREATE POLICY "Privileged syllabus deletes only"
ON public.syllabus_chapters AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged exam sheet deletes only" ON public.exam_sheets;
CREATE POLICY "Privileged exam sheet deletes only"
ON public.exam_sheets AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- 38. website_management_setup.sql
-- ============================================================

-- Website Management Tables
CREATE TABLE IF NOT EXISTS website_welcome_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  image_url TEXT NOT NULL,
  heading TEXT,
  sub_heading TEXT,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS website_gallery (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  event_name TEXT NOT NULL,
  image_url TEXT NOT NULL,
  heading TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add is_live_on_website to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'profiles' AND COLUMN_NAME = 'is_live_on_website') THEN
    ALTER TABLE profiles ADD COLUMN is_live_on_website BOOLEAN DEFAULT false;
  END IF;
END $$;

-- Enable RLS
ALTER TABLE website_welcome_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_gallery ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Website Welcome Images Access" ON website_welcome_images;
CREATE POLICY "Website Welcome Images Access" ON website_welcome_images FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);
DROP POLICY IF EXISTS "Website Gallery Access" ON website_gallery;

CREATE POLICY "Website Gallery Access" ON website_gallery FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- Realtime
CALL public.add_table_to_realtime_once('public', 'website_welcome_images');
CALL public.add_table_to_realtime_once('public', 'website_gallery');


-- ============================================================
-- 39. website_public_access_fix.sql
-- ============================================================

-- ============================================================
-- WEBSITE PUBLIC ACCESS FIX - Run this in Supabase SQL Editor
-- ============================================================

-- 1. Add avatar_url column to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'profiles' AND COLUMN_NAME = 'avatar_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN avatar_url TEXT;
  END IF;
END $$;

-- 2. Add is_live_on_website column to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'profiles' AND COLUMN_NAME = 'is_live_on_website'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_live_on_website BOOLEAN DEFAULT false;
  END IF;
END $$;

-- 3. DROP old incorrect public policies if they exist
DROP POLICY IF EXISTS "Public Read Live Profiles" ON profiles;
DROP POLICY IF EXISTS "Public Read Website Welcome Images" ON website_welcome_images;
DROP POLICY IF EXISTS "Public Read Website Gallery" ON website_gallery;
DROP POLICY IF EXISTS "Public Read School Notices" ON school_notices;

-- 4. TEACHERS & ASSISTANTS - Public can read profiles where is_live_on_website = true
-- This is controlled by Principal from Website Management portal
DROP POLICY IF EXISTS "Public Read Live Teacher Profiles" ON profiles;
CREATE POLICY "Public Read Live Teacher Profiles"
ON profiles
FOR SELECT
TO anon
USING (
  is_live_on_website = true
  AND role IN ('teacher', 'assistant')
);

-- 5. Welcome Images - fully public
DROP POLICY IF EXISTS "Public Read Website Welcome Images" ON website_welcome_images;
CREATE POLICY "Public Read Website Welcome Images"
ON website_welcome_images
FOR SELECT
TO anon
USING (true);

-- 6. Gallery - fully public
DROP POLICY IF EXISTS "Public Read Website Gallery" ON website_gallery;
CREATE POLICY "Public Read Website Gallery"
ON website_gallery
FOR SELECT
TO anon
USING (true);

-- 7. School Notices - fully public
DROP POLICY IF EXISTS "Public Read School Notices" ON school_notices;
CREATE POLICY "Public Read School Notices"
ON school_notices
FOR SELECT
TO anon
USING (true);

-- 8. Grant SELECT to anon role
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON profiles TO anon;
GRANT SELECT ON website_welcome_images TO anon;
GRANT SELECT ON website_gallery TO anon;
GRANT SELECT ON school_notices TO anon;

-- 9. Add website_welcome_images and website_gallery to realtime publication (if not already)
DO $$
BEGIN
  BEGIN
    CALL public.add_table_to_realtime_once('public', 'website_welcome_images');
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    CALL public.add_table_to_realtime_once('public', 'website_gallery');
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    CALL public.add_table_to_realtime_once('public', 'school_notices');
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- ============================================================
-- DONE! Now go to Website Management > Staff Profiles tab
-- Click the Globe button on each teacher to make them LIVE
-- They will instantly appear on the public website.
-- ============================================================
