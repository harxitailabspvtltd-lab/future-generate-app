-- Allow transfer-out students to remain preserved in the students table.
-- Safe to run more than once on an existing Supabase database.

DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  WHERE nsp.nspname = 'public'
    AND rel.relname = 'students'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%status%'
  LIMIT 1;

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.students DROP CONSTRAINT %I', constraint_name);
  END IF;

  ALTER TABLE public.students
    ADD CONSTRAINT students_status_check
    CHECK (status IN ('active', 'graduated', 'left', 'failed', 'transferred'));
END $$;
