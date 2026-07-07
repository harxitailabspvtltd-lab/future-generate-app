-- Profile-targeted, realtime notification system for all portal roles.
-- Run once in the Supabase SQL editor after the core schema migrations.

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('critical', 'warning', 'normal', 'info')),
  link TEXT,
  entity_type TEXT,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS entity_type TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS entity_id TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
ALTER TABLE public.notifications ALTER COLUMN is_read SET DEFAULT FALSE;
ALTER TABLE public.notifications ALTER COLUMN created_at SET DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_school_type
  ON public.notifications(school_id, type, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe
  ON public.notifications(dedupe_key)
  WHERE dedupe_key IS NOT NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.notifications', policy_row.policyname);
  END LOOP;
END $$;

CREATE POLICY "Profiles read own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "Profiles update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Profiles delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);
CREATE POLICY "Profiles create own personal notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (auth.uid() = user_id AND actor_id IS NULL);

CREATE OR REPLACE FUNCTION public.notification_link(p_type TEXT, p_role TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_type = 'student_attendance' THEN CASE WHEN p_role = 'parent' THEN '/parent/attendance' ELSE '/principal/attendance-summary' END
    WHEN p_type = 'staff_attendance' THEN CASE WHEN p_role = 'principal' THEN '/principal/attendance/teachers' WHEN p_role IN ('teacher','assistant','accountant') THEN '/' || p_role || '/my-duty' ELSE '/notifications' END
    WHEN p_type IN ('homework', 'copy_check') THEN CASE
      WHEN p_role = 'parent' THEN '/parent/homework'
      WHEN p_role = 'principal' THEN '/principal/homework'
      WHEN p_role = 'assistant' THEN '/assistant/homework'
      ELSE '/teacher/homework' END
    WHEN p_type IN ('exam', 'test') THEN CASE
      WHEN p_role = 'parent' THEN '/parent/exams'
      WHEN p_role = 'teacher' THEN '/teacher/tests'
      ELSE '/principal/exams' END
    WHEN p_type = 'result' THEN CASE WHEN p_role = 'parent' THEN '/parent/results' WHEN p_role = 'teacher' THEN '/teacher/tests' ELSE '/principal/results' END
    WHEN p_type IN ('certificate', 'marksheet') THEN CASE WHEN p_role = 'parent' THEN '/parent/certificates' WHEN p_role = 'teacher' THEN '/teacher/certification' ELSE '/principal/certification' END
    WHEN p_type = 'notice' THEN CASE WHEN p_role = 'principal' THEN '/principal/communication' WHEN p_role IN ('teacher','assistant','accountant','parent') THEN '/' || p_role || '/notices' ELSE '/notifications' END
    WHEN p_type = 'complaint' THEN CASE WHEN p_role IN ('principal','teacher','assistant','parent') THEN '/' || p_role || '/complaints' ELSE '/notifications' END
    WHEN p_type = 'holiday' THEN CASE WHEN p_role = 'principal' THEN '/principal/holidays' WHEN p_role IN ('teacher','assistant','accountant','parent') THEN '/' || p_role || '/notices' ELSE '/notifications' END
    WHEN p_type IN ('fees', 'fee_verification') THEN CASE WHEN p_role = 'parent' THEN '/parent/fees' WHEN p_role = 'accountant' THEN '/accountant/fees' ELSE '/principal/fees' END
    ELSE '/notifications'
  END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_profile_notification(
  p_user_id UUID,
  p_school_id UUID,
  p_actor_id UUID,
  p_title TEXT,
  p_message TEXT,
  p_type TEXT,
  p_priority TEXT DEFAULT 'normal',
  p_entity_type TEXT DEFAULT NULL,
  p_entity_id TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_dedupe_key TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient_role TEXT;
BEGIN
  IF p_user_id IS NULL OR (p_actor_id IS NOT NULL AND p_user_id = p_actor_id) THEN RETURN; END IF;
  SELECT role INTO recipient_role
  FROM public.profiles
  WHERE id = p_user_id
    AND is_active = TRUE
    AND (role = 'system_admin' OR p_school_id IS NULL OR school_id = p_school_id);
  IF recipient_role IS NULL THEN RETURN; END IF;

  INSERT INTO public.notifications (
    school_id, user_id, actor_id, role, title, message, type, priority,
    link, entity_type, entity_id, metadata, dedupe_key
  ) VALUES (
    p_school_id, p_user_id, p_actor_id, recipient_role, p_title, p_message, p_type,
    CASE WHEN p_priority IN ('critical', 'warning', 'normal', 'info') THEN p_priority ELSE 'normal' END,
    public.notification_link(p_type, recipient_role), p_entity_type, p_entity_id,
    COALESCE(p_metadata, '{}'::jsonb), p_dedupe_key
  )
  ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_system_admins(
  p_school_id UUID, p_title TEXT, p_message TEXT, p_entity_type TEXT, p_entity_id TEXT, p_dedupe_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient RECORD;
BEGIN
  FOR recipient IN SELECT id FROM public.profiles WHERE role = 'system_admin' AND is_active = TRUE
  LOOP
    PERFORM public.enqueue_profile_notification(recipient.id, p_school_id, NULL, p_title, p_message, 'system_alert', 'warning',
      p_entity_type, p_entity_id, '{}'::jsonb, p_dedupe_prefix || ':' || recipient.id::text);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_school_roles(
  p_school_id UUID, p_roles TEXT[], p_actor_id UUID, p_title TEXT, p_message TEXT,
  p_type TEXT, p_priority TEXT, p_entity_type TEXT, p_entity_id TEXT, p_dedupe_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient RECORD;
BEGIN
  FOR recipient IN SELECT id FROM public.profiles WHERE school_id = p_school_id AND is_active = TRUE AND role = ANY(p_roles)
  LOOP
    PERFORM public.enqueue_profile_notification(recipient.id, p_school_id, p_actor_id, p_title, p_message, p_type, p_priority,
      p_entity_type, p_entity_id, '{}'::jsonb, p_dedupe_prefix || ':' || recipient.id::text);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_class_profiles(
  p_school_id UUID, p_class_id UUID, p_actor_id UUID, p_title TEXT, p_message TEXT,
  p_type TEXT, p_priority TEXT, p_entity_type TEXT, p_entity_id TEXT, p_dedupe_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE recipient RECORD;
BEGIN
  FOR recipient IN
    SELECT DISTINCT profile_id AS id FROM public.students
    WHERE school_id = p_school_id AND class_id = p_class_id AND profile_id IS NOT NULL
    UNION
    SELECT class_teacher_id AS id FROM public.classes
    WHERE id = p_class_id AND school_id = p_school_id AND class_teacher_id IS NOT NULL
    UNION
    SELECT teacher_id AS id FROM public.functional_assignments
    WHERE school_id = p_school_id AND target_id = p_class_id AND role_type = 'assistant'
  LOOP
    PERFORM public.enqueue_profile_notification(recipient.id, p_school_id, p_actor_id, p_title, p_message, p_type, p_priority,
      p_entity_type, p_entity_id, '{}'::jsonb, p_dedupe_prefix || ':' || recipient.id::text);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.dispatch_portal_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  payload JSONB := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  old_payload JSONB := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
  school UUID;
  actor UUID;
  entity TEXT;
  student UUID;
  class UUID;
  profile UUID;
  teacher UUID;
  related RECORD;
  event_key TEXT;
  title TEXT;
  message TEXT;
  kind TEXT;
  priority TEXT := 'normal';
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  school := NULLIF(payload->>'school_id', '')::uuid;
  actor := COALESCE(NULLIF(payload->>'created_by', '')::uuid, NULLIF(payload->>'teacher_id', '')::uuid, NULLIF(payload->>'marked_by', '')::uuid, auth.uid());
  entity := payload->>'id';
  event_key := TG_TABLE_NAME || ':' || entity || ':' || TG_OP || ':' || COALESCE(payload->>'status', payload->>'approval_status', 'saved');

  IF TG_TABLE_NAME = 'schools' THEN
    school := NULLIF(payload->>'id', '')::uuid;
    kind := 'system_alert'; title := 'School account update';
    message := COALESCE(payload->>'name', 'School') || ' • Status ' || COALESCE(payload->>'status', 'updated');
    PERFORM public.notify_system_admins(school, title, message, TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME IN ('student_attendance', 'attendance') THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id INTO profile, class FROM public.students WHERE id = student;
    kind := 'student_attendance'; title := 'Attendance updated';
    message := 'Attendance for ' || COALESCE(payload->>'date', 'today') || ' is ' || COALESCE(payload->>'status', 'updated') || '.';
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, CASE WHEN lower(payload->>'status') IN ('absent','late') THEN 'warning' ELSE 'info' END, TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    IF lower(COALESCE(payload->>'status', '')) IN ('absent', 'late') THEN
      PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'warning', TG_TABLE_NAME, entity, event_key || ':admin');
    END IF;

  ELSIF TG_TABLE_NAME = 'staff_attendance' THEN
    profile := NULLIF(payload->>'staff_id', '')::uuid;
    kind := 'staff_attendance'; title := 'Staff attendance updated';
    message := 'Your duty attendance for ' || COALESCE(payload->>'date', 'today') || ' is ' || COALESCE(payload->>'status', 'updated') || '.';
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'info', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'info', TG_TABLE_NAME, entity, event_key || ':admin');

  ELSIF TG_TABLE_NAME = 'homework' THEN
    class := NULLIF(payload->>'class_id', '')::uuid; kind := 'homework'; title := 'Homework assigned';
    message := COALESCE(payload->>'title', 'Homework') || ' • ' || COALESCE(payload->>'subject', 'Subject') || ' • Due ' || COALESCE(payload->>'due_date', 'soon');
    PERFORM public.notify_class_profiles(school, class, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME = 'homework_submissions' THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT s.profile_id, h.class_id, h.teacher_id INTO profile, class, teacher
    FROM public.students s LEFT JOIN public.homework h ON h.id = NULLIF(payload->>'homework_id', '')::uuid WHERE s.id = student;
    kind := 'copy_check'; title := 'Copy check updated';
    message := COALESCE(payload->>'status', 'Updated') || ' • Grade ' || COALESCE(payload->>'grade', 'pending');
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    PERFORM public.enqueue_profile_notification(teacher, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':teacher:' || teacher);

  ELSIF TG_TABLE_NAME IN ('exam_sheets', 'academic_assessments') THEN
    class := NULLIF(payload->>'class_id', '')::uuid;
    kind := CASE WHEN COALESCE(payload->>'assessment_type', '') ILIKE '%test%' THEN 'test' ELSE 'exam' END;
    title := CASE WHEN kind = 'test' THEN 'Test update' ELSE 'Exam update' END;
    message := COALESCE(payload->>'title', payload->>'exam_category', 'Assessment') || ' • ' || COALESCE(payload->>'subject', 'Subject') || ' • ' || COALESCE(payload->>'date', payload->>'exam_date', 'Schedule updated');
    PERFORM public.notify_class_profiles(school, class, actor, title, message, kind, CASE WHEN kind = 'exam' THEN 'warning' ELSE 'normal' END, TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME IN ('assessment_results', 'results') THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id, school_id INTO profile, class, school FROM public.students WHERE id = student;
    kind := 'result'; title := 'Result updated';
    message := 'Marks: ' || COALESCE(payload->>'marks_obtained', payload->>'marks', 'updated') || COALESCE(' • Grade ' || NULLIF(payload->>'grade', ''), '');
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);

  ELSIF TG_TABLE_NAME = 'certificates' THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id INTO profile, class FROM public.students WHERE id = student;
    kind := CASE WHEN COALESCE(payload->>'certificate_type', payload->>'type', '') ILIKE '%marksheet%' THEN 'marksheet' ELSE 'certificate' END;
    title := CASE WHEN kind = 'marksheet' THEN 'Marksheet updated' ELSE 'Certificate updated' END;
    message := COALESCE(payload->>'title', payload->>'certificate_type', 'Document') || ' is ' || COALESCE(payload->>'approval_status', payload->>'status', 'available') || '.';
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);

  ELSIF TG_TABLE_NAME = 'school_notices' THEN
    kind := 'notice'; title := COALESCE(payload->>'title', 'New notice'); message := COALESCE(payload->>'content', payload->>'message', 'A new notice is available.');
    profile := COALESCE(NULLIF(payload->>'target_profile_id', '')::uuid, NULLIF(payload->>'recipient_id', '')::uuid);
    class := COALESCE(NULLIF(payload->>'class_id', '')::uuid, NULLIF(payload->>'target_class_id', '')::uuid);
    IF profile IS NOT NULL THEN
      PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    ELSIF class IS NOT NULL THEN
      PERFORM public.notify_class_profiles(school, class, actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    ELSIF lower(COALESCE(payload->>'target_audience', payload->>'audience', 'all')) IN ('student','students','parent','parents') THEN
      PERFORM public.notify_school_roles(school, ARRAY['parent'], actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    ELSIF lower(COALESCE(payload->>'target_audience', payload->>'audience', 'all')) = 'staff' THEN
      PERFORM public.notify_school_roles(school, ARRAY['principal','teacher','assistant','accountant','warden','driver','conductor'], actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    ELSE
      PERFORM public.notify_school_roles(school, ARRAY['principal','teacher','assistant','accountant','parent','warden','driver','conductor'], actor, title, message, kind, COALESCE(payload->>'priority', 'normal'), TG_TABLE_NAME, entity, event_key);
    END IF;

  ELSIF TG_TABLE_NAME = 'complaints' THEN
    kind := 'complaint'; title := 'Complaint ' || COALESCE(payload->>'status', 'received'); message := COALESCE(payload->>'subject', payload->>'title', 'Complaint') || ' has been updated.';
    profile := NULLIF(payload->>'profile_id', '')::uuid;
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    profile := NULLIF(payload->>'target_id', '')::uuid;
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':target:' || profile);
    PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, event_key || ':admin');

  ELSIF TG_TABLE_NAME = 'holidays' THEN
    kind := 'holiday'; title := COALESCE(payload->>'title', 'Holiday update'); message := COALESCE(payload->>'date', '') || ' • ' || COALESCE(payload->>'description', 'School holiday calendar updated.');
    PERFORM public.notify_school_roles(school, ARRAY['principal','teacher','assistant','accountant','parent','warden','driver','conductor'], actor, title, message, kind, 'info', TG_TABLE_NAME, entity, event_key);

  ELSIF TG_TABLE_NAME IN ('fees', 'fee_installments', 'previous_dues') THEN
    student := NULLIF(payload->>'student_id', '')::uuid;
    SELECT profile_id, class_id INTO profile, class FROM public.students WHERE id = student;
    kind := 'fees'; title := 'Fee account updated'; message := 'Amount ₹' || COALESCE(payload->>'amount', '0') || ' • Status ' || COALESCE(payload->>'status', 'updated');
    PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, CASE WHEN lower(COALESCE(payload->>'status','')) IN ('pending','overdue') THEN 'warning' ELSE 'normal' END, TG_TABLE_NAME, entity, payload, event_key || ':' || profile);

  ELSIF TG_TABLE_NAME = 'fee_payment_approvals' THEN
    kind := 'fee_verification'; title := 'Fee payment verification'; message := 'Payment ₹' || COALESCE(payload->>'amount', '0') || ' is ' || COALESCE(payload->>'status', 'pending') || '.';
    IF lower(COALESCE(payload->>'status', 'pending')) = 'pending' THEN
      PERFORM public.notify_school_roles(school, ARRAY['principal'], actor, title, message, kind, 'warning', TG_TABLE_NAME, entity, event_key || ':admin');
    ELSE
      profile := COALESCE(NULLIF(payload->>'requested_by', '')::uuid, NULLIF(payload->>'created_by', '')::uuid);
      PERFORM public.enqueue_profile_notification(profile, school, actor, title, message, kind, 'normal', TG_TABLE_NAME, entity, payload, event_key || ':' || profile);
    END IF;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Notification dispatch failed for %.%: %', TG_TABLE_NAME, entity, SQLERRM;
  RETURN NEW;
END;
$$;

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'schools','student_attendance','attendance','staff_attendance','homework','homework_submissions',
    'exam_sheets','academic_assessments','assessment_results','results','certificates',
    'school_notices','complaints','holidays','fees','fee_installments','previous_dues','fee_payment_approvals'
  ]
  LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS portal_notification_dispatch ON public.%I', table_name);
      EXECUTE format('CREATE TRIGGER portal_notification_dispatch AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.dispatch_portal_notification()', table_name);
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;

ALTER TABLE public.notifications REPLICA IDENTITY FULL;
NOTIFY pgrst, 'reload schema';
