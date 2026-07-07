-- ============================================================
-- WEBSITE PUBLIC ACCESS FIX - Run this in Supabase SQL Editor
-- ============================================================

-- 1. Add avatar_url column to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'profiles' AND COLUMN_NAME = 'avatar_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN avatar_url TEXT;
  END IF;
END $$;

-- 2. Add is_live_on_website column to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'profiles' AND COLUMN_NAME = 'is_live_on_website'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_live_on_website BOOLEAN DEFAULT false;
  END IF;
END $$;

-- 3. DROP old incorrect public policies if they exist
DROP POLICY IF EXISTS "Public Read Live Profiles" ON profiles;
DROP POLICY IF EXISTS "Public Read Website Welcome Images" ON website_welcome_images;
DROP POLICY IF EXISTS "Public Read Website Gallery" ON website_gallery;
DROP POLICY IF EXISTS "Public Read School Notices" ON school_notices;

-- 4. TEACHERS & ASSISTANTS - Public can read profiles where is_live_on_website = true
-- This is controlled by Principal from Website Management portal
CREATE POLICY "Public Read Live Teacher Profiles"
ON profiles
FOR SELECT
TO anon
USING (
  is_live_on_website = true
  AND role IN ('teacher', 'assistant')
);

-- 5. Welcome Images - fully public
CREATE POLICY "Public Read Website Welcome Images"
ON website_welcome_images
FOR SELECT
TO anon
USING (true);

-- 6. Gallery - fully public
CREATE POLICY "Public Read Website Gallery"
ON website_gallery
FOR SELECT
TO anon
USING (true);

-- 7. School Notices - fully public
CREATE POLICY "Public Read School Notices"
ON school_notices
FOR SELECT
TO anon
USING (true);

-- 8. Grant SELECT to anon role
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON profiles TO anon;
GRANT SELECT ON website_welcome_images TO anon;
GRANT SELECT ON website_gallery TO anon;
GRANT SELECT ON school_notices TO anon;

-- 9. Add website_welcome_images and website_gallery to realtime publication (if not already)
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE website_welcome_images;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE website_gallery;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE school_notices;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- ============================================================
-- DONE! Now go to Website Management > Staff Profiles tab
-- Click the Globe button on each teacher to make them LIVE
-- They will instantly appear on the public website.
-- ============================================================
