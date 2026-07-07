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
    ALTER PUBLICATION supabase_realtime ADD TABLE student_attendance;
  END IF;
END $$;
