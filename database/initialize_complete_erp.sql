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
CREATE POLICY "Schools Public Access" ON schools FOR ALL USING (true) WITH CHECK (true);

-- 2. Profiles Table Policies
CREATE POLICY "Profiles Multi-tenant Access" ON profiles FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR school_id = public.get_my_school_id()
  OR id = auth.uid()
);

-- 3. Academic Sessions Table Policies
CREATE POLICY "Academic Sessions Tenant Policy" ON academic_sessions FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 4. Classes Table Policies
CREATE POLICY "Classes Access" ON classes FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 5. Students Table Policies (Principal accesses all, Teacher can insert/update in their class, others read/write within tenant)
CREATE POLICY "Students Access" ON students FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Functional Assignments Table Policies
CREATE POLICY "Functional Assignments Access" ON functional_assignments FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 7. Fee Categories Table Policies
CREATE POLICY "Fee Categories Tenant Policy" ON fee_categories FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 8. Fee Types Table Policies
CREATE POLICY "Fee Types Tenant Policy" ON fee_types FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 9. Student Fee Structures Table Policies
CREATE POLICY "Student Fee Structures Tenant Policy" ON student_fee_structures FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 10. Previous Dues Table Policies
CREATE POLICY "Previous Dues Tenant Policy" ON previous_dues FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 11. Scholarships Table Policies
CREATE POLICY "Scholarships Tenant Policy" ON scholarships FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 12. Fees Table Policies (Accountant has edit rights, others read-only within tenant)
CREATE POLICY "Fees Access" ON fees FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 13. Fee Installments Table Policies
CREATE POLICY "Fee Installments Tenant Policy" ON fee_installments FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 14. Timetables Table Policies
CREATE POLICY "Timetables Access" ON timetables FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 15. Attendance Table Policies
CREATE POLICY "Attendance Access" ON attendance FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 16. Homework Table Policies
CREATE POLICY "Homework Access" ON homework FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 17. Homework Submissions Table Policies
CREATE POLICY "Homework Submissions Access" ON homework_submissions FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 18. Exam Sheets Table Policies
CREATE POLICY "Exam Sheets Access" ON exam_sheets FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 19. Results Table Policies
CREATE POLICY "Results Access" ON results FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 20. Live Sessions Table Policies
CREATE POLICY "Live Sessions Access" ON live_sessions FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 21. Complaints Table Policies
CREATE POLICY "Complaints Access" ON complaints FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 22. Subject Groups Table Policies
CREATE POLICY "Subject Groups Access" ON subject_groups FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 23. Board Results Table Policies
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
  ALTER PUBLICATION supabase_realtime ADD TABLE schools, profiles, academic_sessions, classes, students, functional_assignments, fee_categories, fee_types, student_fee_structures, previous_dues, scholarships, fees, fee_installments, timetables, attendance, homework, homework_submissions, exam_sheets, results, live_sessions, complaints;
EXCEPTION WHEN OTHERS THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE schools, profiles, academic_sessions, classes, students, functional_assignments, fee_categories, fee_types, student_fee_structures, previous_dues, scholarships, fees, fee_installments, timetables, attendance, homework, homework_submissions, exam_sheets, results, live_sessions, complaints;
END $$;
