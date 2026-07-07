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
ALTER PUBLICATION supabase_realtime ADD TABLE staff_attendance;
