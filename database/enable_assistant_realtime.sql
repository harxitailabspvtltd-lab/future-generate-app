-- Enable Realtime for Assistant Portal Tables
DO $$ 
BEGIN
  -- 1. Syllabus Chapters
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'syllabus_chapters') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'syllabus_chapters') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE syllabus_chapters;
    END IF;
  END IF;

  -- 2. Consolidated Results
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'consolidated_results') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'consolidated_results') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE consolidated_results;
    END IF;
  END IF;

  -- 3. Live Sessions (if not already added)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'live_sessions') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'live_sessions') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE live_sessions;
    END IF;
  END IF;
END $$;
