-- =====================================================
-- Migration to fix Homework and Syllabus schema
-- Adds missing columns and tables required for homework assignment and copy checking
-- Run this in Supabase SQL Editor
-- =====================================================

-- 1. Create syllabus_chapters table if not exists
CREATE TABLE IF NOT EXISTS public.syllabus_chapters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
  subject TEXT NOT NULL,
  chapter_name TEXT NOT NULL,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Update homework table with missing columns
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS chapter_id UUID REFERENCES public.syllabus_chapters(id) ON DELETE SET NULL;
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS work_details JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS copy_check_finalized BOOLEAN DEFAULT FALSE;

-- 3. Update homework_submissions table with missing columns and updated status
ALTER TABLE public.homework_submissions ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE public.homework_submissions ADD COLUMN IF NOT EXISTS graded_at TIMESTAMPTZ;

-- 4. Update homework_submissions status check
DO $$
BEGIN
    ALTER TABLE public.homework_submissions DROP CONSTRAINT IF EXISTS homework_submissions_status_check;
EXCEPTION
    WHEN undefined_object THEN null;
END $$;

ALTER TABLE public.homework_submissions ADD CONSTRAINT homework_submissions_status_check 
  CHECK (status IN ('Pending', 'Checked', 'Resubmit', 'Unchecked', 'Incomplete'));

-- 5. Enable RLS and Policies for syllabus_chapters
ALTER TABLE public.syllabus_chapters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Syllabus Chapters Security" ON public.syllabus_chapters;
CREATE POLICY "Syllabus Chapters Security" ON public.syllabus_chapters FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Enable Realtime
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'syllabus_chapters') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.syllabus_chapters;
  END IF;
END $$;

-- 7. Reload Schema Cache
NOTIFY pgrst, 'reload schema';

-- Done!
