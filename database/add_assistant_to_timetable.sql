-- Future Generate School (F.G.S)
-- Timetable Assistant & Conflict Management Migration

-- STEP 1: Run this block in the Supabase SQL Editor
-- ====================================================================================

-- 1. Add the missing assistant_id column
ALTER TABLE timetables ADD COLUMN IF NOT EXISTS assistant_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- 2. Add the Unique Constraint for Class Schedule (Enables Auto-Update/Replacement)
-- This ensures one class cannot have two different periods at the same time.
ALTER TABLE timetables DROP CONSTRAINT IF EXISTS unique_class_period;
ALTER TABLE timetables ADD CONSTRAINT unique_class_period UNIQUE (school_id, class_id, day_of_week, period_number);

-- 3. Add Teacher/Assistant Safety Constraints (Prevents Double-Booking)
-- Prevents a main teacher from being assigned to two classes at once.
ALTER TABLE timetables DROP CONSTRAINT IF EXISTS unique_teacher_period;
ALTER TABLE timetables ADD CONSTRAINT unique_teacher_period UNIQUE (school_id, teacher_id, day_of_week, period_number);

-- Prevents an assistant teacher from being assigned to two classes at once.
ALTER TABLE timetables DROP CONSTRAINT IF EXISTS unique_assistant_period;
ALTER TABLE timetables ADD CONSTRAINT unique_assistant_period UNIQUE (school_id, assistant_id, day_of_week, period_number);


-- STEP 2: Verification (Run this separately to confirm success)
-- ====================================================================================
-- SELECT column_name FROM information_schema.columns 
-- WHERE table_name = 'timetables' AND column_name = 'assistant_id';
