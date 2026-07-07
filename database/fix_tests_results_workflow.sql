-- Repair and harden the Class Test -> Grading -> Parent Results workflow.
-- Run once in the Supabase SQL Editor for an existing database.

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS exam_category TEXT;

ALTER TABLE public.academic_assessments
ALTER COLUMN exam_category SET DEFAULT 'Class Test';

UPDATE public.academic_assessments
SET exam_category = CASE
  WHEN assessment_type IN ('Test', 'Class Test') THEN 'Class Test'
  ELSE COALESCE(NULLIF(assessment_type, ''), 'Academic Exam')
END
WHERE exam_category IS NULL OR exam_category = '';

ALTER TABLE public.academic_assessments
ALTER COLUMN exam_category SET NOT NULL;

ALTER TABLE public.academic_assessments
DROP CONSTRAINT IF EXISTS academic_assessments_exam_category_check;

ALTER TABLE public.academic_assessments
ADD CONSTRAINT academic_assessments_exam_category_check
CHECK (exam_category IN ('Class Test', 'Unit Test', 'Unit Test 1', 'Quarterly', 'Half Yearly', 'Unit Test 2', 'Final Year', 'Final', 'Academic Exam'));

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS chapter_id UUID REFERENCES public.syllabus_chapters(id) ON DELETE SET NULL;

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.academic_assessments
ADD COLUMN IF NOT EXISTS results_published BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.assessment_results
ADD COLUMN IF NOT EXISTS school_id TEXT;

ALTER TABLE public.assessment_results
ADD COLUMN IF NOT EXISTS teacher_id TEXT;

UPDATE public.assessment_results AS result
SET school_id = assessment.school_id
FROM public.academic_assessments AS assessment
WHERE result.assessment_id = assessment.id
  AND result.school_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_assessment_results_assessment_student
ON public.assessment_results (assessment_id, student_id);

CREATE INDEX IF NOT EXISTS idx_academic_assessments_school_class_type_date
ON public.academic_assessments (school_id, class_id, assessment_type, date DESC);

CREATE INDEX IF NOT EXISTS idx_academic_assessments_chapter
ON public.academic_assessments (chapter_id);

CREATE INDEX IF NOT EXISTS idx_assessment_results_school_student
ON public.assessment_results (school_id, student_id);

NOTIFY pgrst, 'reload schema';
