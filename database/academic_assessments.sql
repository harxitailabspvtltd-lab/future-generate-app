-- Create academic_assessments table
CREATE TABLE IF NOT EXISTS public.academic_assessments (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    school_id TEXT NOT NULL,
    session_id UUID,
    class_id TEXT NOT NULL,
    created_by TEXT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    assessment_type TEXT NOT NULL, -- 'Class Test' or 'Academic Exam'
    exam_category TEXT NOT NULL, -- 'Unit Test', 'Unit Test 1', 'Half Yearly', 'Unit Test 2', 'Final Year'
    date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    max_marks NUMERIC DEFAULT 100,
    passing_marks NUMERIC DEFAULT 33,
    is_online BOOLEAN DEFAULT false,
    is_published BOOLEAN DEFAULT false,
    results_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create assessment_results table
CREATE TABLE IF NOT EXISTS public.assessment_results (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    assessment_id UUID REFERENCES public.academic_assessments(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL,
    marks_obtained NUMERIC DEFAULT 0,
    grade TEXT,
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(assessment_id, student_id)
);

-- Enable RLS
ALTER TABLE public.academic_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;

-- Policies for academic_assessments
CREATE POLICY "Enable read access for all authenticated users on academic_assessments"
    ON public.academic_assessments FOR SELECT
    TO authenticated USING (true);

CREATE POLICY "Enable insert access for authenticated users on academic_assessments"
    ON public.academic_assessments FOR INSERT
    TO authenticated WITH CHECK (true);

CREATE POLICY "Enable update access for authenticated users on academic_assessments"
    ON public.academic_assessments FOR UPDATE
    TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable delete access for authenticated users on academic_assessments"
    ON public.academic_assessments FOR DELETE
    TO authenticated USING (true);

-- Policies for assessment_results
CREATE POLICY "Enable read access for all authenticated users on assessment_results"
    ON public.assessment_results FOR SELECT
    TO authenticated USING (true);

CREATE POLICY "Enable insert access for authenticated users on assessment_results"
    ON public.assessment_results FOR INSERT
    TO authenticated WITH CHECK (true);

CREATE POLICY "Enable update access for authenticated users on assessment_results"
    ON public.assessment_results FOR UPDATE
    TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Enable delete access for authenticated users on assessment_results"
    ON public.assessment_results FOR DELETE
    TO authenticated USING (true);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.academic_assessments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.assessment_results;
