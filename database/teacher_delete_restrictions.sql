-- Teachers may create and update academic records, but cannot delete them.
-- Restrictive policies are combined with the existing tenant access policies.

DROP POLICY IF EXISTS "Privileged student deletes only" ON public.students;
CREATE POLICY "Privileged student deletes only"
ON public.students AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged homework deletes only" ON public.homework;
CREATE POLICY "Privileged homework deletes only"
ON public.homework AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged submission deletes only" ON public.homework_submissions;
CREATE POLICY "Privileged submission deletes only"
ON public.homework_submissions AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged syllabus deletes only" ON public.syllabus_chapters;
CREATE POLICY "Privileged syllabus deletes only"
ON public.syllabus_chapters AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

DROP POLICY IF EXISTS "Privileged exam sheet deletes only" ON public.exam_sheets;
CREATE POLICY "Privileged exam sheet deletes only"
ON public.exam_sheets AS RESTRICTIVE
FOR DELETE
USING (public.get_my_role() IN ('principal', 'system_admin', 'school_admin'));

NOTIFY pgrst, 'reload schema';
