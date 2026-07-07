-- CLEAN RESET (Optional: Uncomment to reset database)
-- DROP TABLE IF EXISTS results CASCADE;
-- DROP TABLE IF EXISTS exam_sheets CASCADE;
-- DROP TABLE IF EXISTS homework_submissions CASCADE;
-- DROP TABLE IF EXISTS homework CASCADE;
-- DROP TABLE IF EXISTS fees CASCADE;
-- DROP TABLE IF EXISTS attendance CASCADE;
-- DROP TABLE IF EXISTS timetables CASCADE;
-- DROP TABLE IF EXISTS students CASCADE;
-- DROP TABLE IF EXISTS academic_sessions CASCADE;
-- DROP TABLE IF EXISTS profiles CASCADE;
-- DROP TABLE IF EXISTS schools CASCADE;
-- Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- 1. Schools Table (Multi-tenancy)
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  school_code TEXT UNIQUE NOT NULL,
  address TEXT,
  phone TEXT,
  status TEXT DEFAULT 'pending' CHECK (
    status IN ('pending', 'verified', 'rejected', 'deactivated')
  ),
  periods_per_day INTEGER DEFAULT 8,
  period_duration INTEGER DEFAULT 45,
  lunch_duration INTEGER DEFAULT 30,
  school_start_time TIME DEFAULT '08:00:00',
  staff_late_time TIME DEFAULT '08:00:00',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- 2. Profiles Table (Global User Table)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  role TEXT NOT NULL CHECK (
    role IN (
      'system_admin',
      'principal',
      'teacher',
      'accountant',
      'parent'
    )
  ),
  email TEXT,
  full_name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- 3. Academic Sessions (April to March Logic)
CREATE TABLE academic_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id),
  name TEXT NOT NULL,
  start_date DATE DEFAULT '2025-04-01',
  end_date DATE DEFAULT '2026-03-31',
  is_active BOOLEAN DEFAULT true
);
-- 4. Students Table
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  profile_id UUID REFERENCES profiles(id),
  current_class INTEGER,
  class_id UUID,
  class_name TEXT,
  roll_number INTEGER,
  full_name TEXT,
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
  session_id UUID REFERENCES academic_sessions(id),
  status TEXT DEFAULT 'active' CHECK (
    status IN ('active', 'graduated', 'left', 'failed', 'transferred')
  )
);
-- 5. Timetable Table
CREATE TABLE timetables (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  class_id INTEGER NOT NULL,
  period_number INTEGER NOT NULL,
  day_of_week TEXT NOT NULL,
  teacher_id UUID REFERENCES profiles(id),
  subject TEXT NOT NULL,
  start_time TIME,
  end_time TIME
);
-- 6. Attendance Table
CREATE TABLE attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  student_id UUID REFERENCES students(id) NOT NULL,
  date DATE DEFAULT CURRENT_DATE,
  status TEXT CHECK (status IN ('Present', 'Absent', 'Leave')),
  marked_by UUID REFERENCES profiles(id)
);
-- 7. Fees Table
CREATE TABLE fees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  student_id UUID REFERENCES students(id),
  amount DECIMAL NOT NULL,
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'COD', 'Online')),
  status TEXT DEFAULT 'paid',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- 8. Homework & Submissions (Copy Check)
CREATE TABLE homework (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  teacher_id UUID REFERENCES profiles(id),
  class_id INTEGER,
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE homework_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  homework_id UUID REFERENCES homework(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id),
  file_url TEXT,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Checked', 'Resubmit')),
  teacher_remarks TEXT,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);
-- 9. Exams & Results
CREATE TABLE exam_sheets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  title TEXT NOT NULL,
  class_id INTEGER,
  subject TEXT NOT NULL,
  exam_date DATE,
  max_marks INTEGER DEFAULT 100
);
CREATE TABLE results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  exam_id UUID REFERENCES exam_sheets(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id),
  marks_obtained DECIMAL NOT NULL,
  result_status TEXT CHECK (result_status IN ('Pass', 'Fail')),
  teacher_remarks TEXT,
  announced_at TIMESTAMPTZ DEFAULT NOW()
);
-- Enable RLS
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;
-- Multi-tenant Policies
-- 1. Schools Table Policies
-- Allow public access to support "No Auth" admin panel as requested
CREATE POLICY "Schools Public Access" ON schools FOR ALL USING (true) WITH CHECK (true);
-- 2. Profiles Table Policies
-- Avoid recursion: Check JWT metadata.
CREATE POLICY "Profiles Admin Access" ON profiles FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
);
CREATE POLICY "Profiles Tenant Access" ON profiles FOR
SELECT USING (
    school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
    OR id = auth.uid()
  );
-- 3. Students Table Policies
CREATE POLICY "Students Access" ON students FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
-- 4. Fees Table Policies
CREATE POLICY "Fees Access" ON fees FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
-- 5. Timetable Table Policies
CREATE POLICY "Timetable Access" ON timetables FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
-- 6. Attendance Table Policies
CREATE POLICY "Attendance Access" ON attendance FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
-- 7. Homework & Submissions Policies
CREATE POLICY "Homework Access" ON homework FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
CREATE POLICY "Submissions Access" ON homework_submissions FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
-- 8. Exams & Results Policies
CREATE POLICY "Exam Sheets Access" ON exam_sheets FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
CREATE POLICY "Results Access" ON results FOR ALL USING (
  (auth.jwt()->'user_metadata'->>'role') = 'system_admin'
  OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid
);
-- Trigger for Automatic Profile Creation
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger AS $$ BEGIN
INSERT INTO public.profiles (id, email, full_name, role, school_id, phone, address)
VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'name', 'User'),
    COALESCE(new.raw_user_meta_data->>'role', 'parent'),
    (new.raw_user_meta_data->>'school_id')::uuid,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'address'
  );
RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
CREATE OR REPLACE TRIGGER on_auth_user_created
AFTER
INSERT ON auth.users FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
