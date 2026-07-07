-- Realtime and query support for the principal academic process monitor.

CREATE INDEX IF NOT EXISTS idx_homework_school_class_due
ON public.homework (school_id, class_id, due_date DESC);

CREATE INDEX IF NOT EXISTS idx_syllabus_chapters_school_class_subject
ON public.syllabus_chapters (school_id, class_id, subject);

CREATE INDEX IF NOT EXISTS idx_homework_submissions_school_homework_student
ON public.homework_submissions (school_id, homework_id, student_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'homework'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.homework;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'homework_submissions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.homework_submissions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'syllabus_chapters'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.syllabus_chapters;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
