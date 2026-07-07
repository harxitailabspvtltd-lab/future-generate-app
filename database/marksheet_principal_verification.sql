-- Marksheet principal verification workflow
-- Teacher marksheets are saved as pending first. Students/parents should only see
-- records after the principal final-issues them.

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'issued'
CHECK (approval_status IN ('pending', 'issued', 'rejected'));

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ;

ALTER TABLE public.certificates
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

UPDATE public.certificates
SET
  approval_status = COALESCE(approval_status, 'issued'),
  issued_at = COALESCE(issued_at, created_at)
WHERE approval_status IS NULL OR issued_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_certificates_school_approval
ON public.certificates (school_id, approval_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_student_approval
ON public.certificates (student_id, approval_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_teacher_approval
ON public.certificates (teacher_id, approval_status, created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'certificates'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.certificates;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
