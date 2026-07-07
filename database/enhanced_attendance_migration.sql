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
