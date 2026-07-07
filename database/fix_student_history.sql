-- ==========================================================
-- F.G.S: STUDENT HISTORY & TRACKING SYSTEM
-- Purpose: Logs important life-cycle events for students.
-- ==========================================================

-- 1. Create the Student History table
CREATE TABLE IF NOT EXISTS public.student_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
    student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
    event_type TEXT NOT NULL, -- e.g., 'Promotion', 'Transfer', 'Admission', 'Left'
    event_date DATE DEFAULT CURRENT_DATE,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Performance Indexing
CREATE INDEX IF NOT EXISTS idx_student_history_student_id ON public.student_history(student_id);
CREATE INDEX IF NOT EXISTS idx_student_history_school_id ON public.student_history(school_id);

-- 3. Security (Row Level Security)
ALTER TABLE public.student_history ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Student History Access Policy" ON public.student_history;
CREATE POLICY "Student History Access Policy" ON public.student_history FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR school_id = public.get_my_school_id()
);

-- 4. Enable Realtime
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_history') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE student_history;
  END IF;
END $$;

-- 5. Final Notification
NOTIFY pgrst, 'reload schema';
