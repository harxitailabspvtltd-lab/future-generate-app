-- Fast session-wise preserved-student history lookups.
-- Run once in Supabase SQL Editor for an existing database.

CREATE INDEX IF NOT EXISTS idx_students_school_status_session_class
ON public.students (school_id, status, session_id, class_id);

CREATE INDEX IF NOT EXISTS idx_fees_student_created
ON public.fees (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fee_installments_student_due
ON public.fee_installments (student_id, due_date DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_student_issue
ON public.certificates (student_id, issue_date DESC);

CREATE INDEX IF NOT EXISTS idx_homework_submissions_student_homework
ON public.homework_submissions (student_id, homework_id);

CREATE INDEX IF NOT EXISTS idx_assessment_results_student_assessment
ON public.assessment_results (student_id, assessment_id);

CREATE INDEX IF NOT EXISTS idx_results_student_exam
ON public.results (student_id, exam_id);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date
ON public.attendance (student_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_student_history_student_event
ON public.student_history (student_id, event_date DESC);
