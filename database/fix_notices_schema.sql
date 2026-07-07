-- Future Generate School (F.G.S)
-- MASTER NOTICE BOARD SETUP & FIX
-- This script creates the table if missing AND adds all necessary columns.

-- 1. Create the base table if it doesn't exist
CREATE TABLE IF NOT EXISTS school_notices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES schools(id) NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    target_audience TEXT NOT NULL DEFAULT 'All',
    priority TEXT DEFAULT 'Normal',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Add extended columns (Class targeting & Author tracking)
ALTER TABLE school_notices ADD COLUMN IF NOT EXISTS target_class_id UUID REFERENCES classes(id) ON DELETE CASCADE;
ALTER TABLE school_notices ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- 3. Enable Security (RLS)
ALTER TABLE school_notices ENABLE ROW LEVEL SECURITY;

-- 4. Create Security Policies
-- Everyone in the school can view notices
DROP POLICY IF EXISTS "School Notices View Policy" ON school_notices;
CREATE POLICY "School Notices View Policy" ON school_notices FOR SELECT
USING (
  school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
);

-- Only Principals and System Admins can manage (Insert/Update/Delete)
DROP POLICY IF EXISTS "School Notices Admin Policy" ON school_notices;
CREATE POLICY "School Notices Admin Policy" ON school_notices FOR ALL
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('principal', 'system_admin')
);

-- 5. Enable Realtime (Broadcast updates instantly)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'school_notices') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE school_notices;
  END IF;
END $$;
