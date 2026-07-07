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
    ALTER PUBLICATION supabase_realtime ADD TABLE staff_attendance;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
