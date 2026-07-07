-- Future Generate School (F.G.S)
-- CORE REALTIME ACTIVATION MIGRATION (SAFE VERSION)
-- This script enables "Instant Updates" by safely checking if tables exist first.

-- 1. Student Attendance
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_attendance') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_attendance') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE student_attendance;
    END IF;
  END IF;
END $$;

-- 2. Fees
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'fees') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'fees') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE fees;
    END IF;
  END IF;
END $$;

-- 3. Homework
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'homework') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'homework') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE homework;
    END IF;
  END IF;
END $$;

-- 4. Timetables
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'timetables') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'timetables') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE timetables;
    END IF;
  END IF;
END $$;

-- 5. School Notices (Check both possible names)
DO $$ 
BEGIN
  -- Try 'school_notices'
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'school_notices') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'school_notices') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE school_notices;
    END IF;
  END IF;
  
  -- Also check for 'notices' just in case
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notices') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'notices') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE notices;
    END IF;
  END IF;
END $$;
