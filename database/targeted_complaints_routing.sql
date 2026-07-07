-- Targeted complaints routing
-- Run this in Supabase SQL editor if your complaints table is missing target routing columns.
--
-- Routing:
--   Principal complaint -> target_role = 'principal', target_id = principal profile id
--   Teacher complaint -> target_role = 'teacher', target_id = selected timetable teacher profile id

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS target_role TEXT DEFAULT 'principal',
  ADD COLUMN IF NOT EXISTS target_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

UPDATE complaints
SET target_role = COALESCE(target_role, 'principal')
WHERE target_role IS NULL;

CREATE INDEX IF NOT EXISTS idx_complaints_school_target
ON complaints (school_id, target_role, target_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_complaints_profile
ON complaints (school_id, profile_id, created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'complaints') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'complaints'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.complaints;
    END IF;
  END IF;
END $$;

-- Useful checks:
-- Principal inbox:
-- SELECT * FROM complaints WHERE school_id = 'SCHOOL_UUID' AND target_role = 'principal';
--
-- Teacher inbox:
-- SELECT * FROM complaints WHERE school_id = 'SCHOOL_UUID' AND target_id = 'TEACHER_PROFILE_UUID';
