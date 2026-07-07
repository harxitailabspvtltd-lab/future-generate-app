-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Schools Table
CREATE TABLE IF NOT EXISTS schools (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  school_code TEXT UNIQUE NOT NULL,
  address TEXT,
  phone TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  periods_per_day INTEGER DEFAULT 8,
  period_duration INTEGER DEFAULT 45,
  lunch_duration INTEGER DEFAULT 30,
  school_start_time TIME DEFAULT '08:00:00',
  staff_late_time TIME DEFAULT '08:00:00',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Profiles Table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  role TEXT NOT NULL CHECK (role IN ('principal', 'teacher', 'accountant', 'parent', 'assistant')),
  email TEXT,
  full_name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  specialization TEXT,
  phone TEXT,
  address TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Academic Sessions Table
CREATE TABLE IF NOT EXISTS academic_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id),
  name TEXT NOT NULL,
  start_date DATE DEFAULT '2025-04-01',
  end_date DATE DEFAULT '2026-03-31',
  is_active BOOLEAN DEFAULT true
);

-- 4. Classes Table
CREATE TABLE IF NOT EXISTS classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  name TEXT NOT NULL,
  section TEXT NOT NULL,
  class_teacher_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, name, section)
);

-- 5. Students Table
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  profile_id UUID REFERENCES profiles(id),
  class_id UUID REFERENCES classes(id),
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
  session_id UUID REFERENCES academic_sessions(id),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'graduated', 'left', 'failed', 'transferred')),
  added_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Fees Table
CREATE TABLE IF NOT EXISTS fees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  student_id UUID REFERENCES students(id),
  amount DECIMAL NOT NULL,
  receipt_no TEXT UNIQUE,
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'COD', 'Online')),
  status TEXT DEFAULT 'paid',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Homework Table
CREATE TABLE IF NOT EXISTS homework (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  teacher_id UUID REFERENCES profiles(id),
  class_id UUID REFERENCES classes(id),
  title TEXT NOT NULL,
  description TEXT,
  homework_type TEXT,
  due_date DATE,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework ENABLE ROW LEVEL SECURITY;

-- --- SECURE ACCESS FUNCTIONS (SECURITY DEFINER to avoid recursion) ---

-- Get user role
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Get user school_id
CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS UUID AS $$
  SELECT school_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Check if user is active AND school is verified
CREATE OR REPLACE FUNCTION public.is_fully_authorized()
RETURNS BOOLEAN AS $$
DECLARE
  v_role TEXT;
  v_is_active BOOLEAN;
  v_school_status TEXT;
BEGIN
  -- Get user info without triggering RLS recursively
  SELECT p.role, p.is_active, s.status INTO v_role, v_is_active, v_school_status
  FROM public.profiles p
  LEFT JOIN public.schools s ON p.school_id = s.id
  WHERE p.id = auth.uid();

  -- System Admin always authorized
  IF v_role = 'system_admin' THEN
    RETURN TRUE;
  END IF;

  -- Must be active profile and verified school
  RETURN (COALESCE(v_is_active, FALSE) = TRUE AND v_school_status = 'verified');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --- RLS POLICIES ---

-- 1. Schools Policies
DROP POLICY IF EXISTS "System Admin Schools" ON schools;
CREATE POLICY "System Admin Schools" ON schools FOR ALL 
USING (public.get_my_role() = 'system_admin');

DROP POLICY IF EXISTS "User School View" ON schools;
CREATE POLICY "User School View" ON schools FOR SELECT 
USING (id = public.get_my_school_id());

-- 2. Profiles Policies
DROP POLICY IF EXISTS "Profiles Security" ON profiles;
CREATE POLICY "Profiles Security" ON profiles FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 3. Academic Sessions
DROP POLICY IF EXISTS "Sessions Security" ON academic_sessions;
CREATE POLICY "Sessions Security" ON academic_sessions FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 4. Classes
DROP POLICY IF EXISTS "Classes Security" ON classes;
CREATE POLICY "Classes Security" ON classes FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 5. Students
DROP POLICY IF EXISTS "Students Security" ON students;
CREATE POLICY "Students Security" ON students FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Fees
DROP POLICY IF EXISTS "Fees Security" ON fees;
CREATE POLICY "Fees Security" ON fees FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 7. Homework
DROP POLICY IF EXISTS "Homework Security" ON homework;
CREATE POLICY "Homework Security" ON homework FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- --- AUTH TRIGGERS ---

-- Function to handle new user profiles automatically
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, school_id)
  VALUES (
    new.id, 
    new.email,
    COALESCE(new.raw_user_meta_data->>'name', 'User'), 
    COALESCE(new.raw_user_meta_data->>'role', 'parent'),
    (new.raw_user_meta_data->>'school_id')::uuid
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on Auth Signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
