-- =====================================================
-- MIGRATION: Enable Realtime for academic_sessions
-- Run this in Supabase SQL Editor
-- =====================================================

-- Step 1: Enable Supabase Realtime on academic_sessions table
ALTER PUBLICATION supabase_realtime ADD TABLE academic_sessions;

-- Step 2: Verify Realtime is enabled
-- You can check in Supabase Dashboard > Database > Replication
-- The table should appear in the supabase_realtime publication

-- Step 3: Also ensure profiles table has avatar_url column (for photo upload feature)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Step 4: Ensure students table has id_card_photo_url column
ALTER TABLE students ADD COLUMN IF NOT EXISTS id_card_photo_url TEXT;

-- Step 5: Also ensure guardian fields exist
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_name TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_phone TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS dob DATE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS blood_group TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS admission_number TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS admission_date DATE;

-- Done! After running this, Sessions will update in realtime across the app.
