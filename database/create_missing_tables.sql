-- 1. Create Holidays Table
CREATE TABLE IF NOT EXISTS public.holidays (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'all' CHECK (type IN ('students', 'all')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (school_id, date)
);

-- 2. Create Certificates Table
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  certificate_type TEXT NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  certificate_no TEXT UNIQUE NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Enable RLS
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for Holidays
DROP POLICY IF EXISTS "Holidays Security" ON public.holidays;
CREATE POLICY "Holidays Security" ON public.holidays FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 5. RLS Policies for Certificates
DROP POLICY IF EXISTS "Certificates Security" ON public.certificates;
CREATE POLICY "Certificates Security" ON public.certificates FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- 6. Reload Schema Cache
NOTIFY pgrst, 'reload schema';
