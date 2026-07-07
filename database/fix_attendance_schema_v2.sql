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
