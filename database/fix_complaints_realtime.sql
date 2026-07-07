-- Future Generate School (F.G.S)
-- COMPLAINTS REALTIME & STATUS FIX
-- Run this in your Supabase SQL Editor to make the Complaints section "Fully Working".

-- 1. Ensure the status CHECK constraint allows for future expansion if needed
-- Currently it allows 'pending' and 'resolved'. 
ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check;
ALTER TABLE complaints ADD CONSTRAINT complaints_status_check 
CHECK (status IN ('pending', 'resolved', 'open', 'in-progress', 'closed'));

-- 2. Activate Realtime for Complaints
-- This ensures the Principal sees new complaints as soon as a Parent posts them.
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'complaints') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'complaints') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE complaints;
    END IF;
  END IF;
END $$;
