-- Teacher-led homework checking: students do not upload submissions.
-- Run this once in the Supabase SQL editor for an existing database.

ALTER TABLE public.homework_submissions
ADD COLUMN IF NOT EXISTS grade TEXT;

ALTER TABLE public.homework_submissions
ADD COLUMN IF NOT EXISTS teacher_feedback TEXT;

NOTIFY pgrst, 'reload schema';
