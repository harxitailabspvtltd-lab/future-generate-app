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
ALTER PUBLICATION supabase_realtime ADD TABLE student_attendance;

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
