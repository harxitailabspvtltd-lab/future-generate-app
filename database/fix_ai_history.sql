-- ==========================================================
-- HARXIT TECH AI: CHAT HISTORY & AUDIT SYSTEM
-- Purpose: Logs AI interactions for history and principal audit.
-- ==========================================================

-- 1. Create the AI Chat History table
CREATE TABLE IF NOT EXISTS public.ai_chat_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    message TEXT NOT NULL,
    response TEXT NOT NULL,
    moderation_status TEXT DEFAULT 'Normal',
    reported_to_principal BOOLEAN DEFAULT FALSE,
    role TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Performance Indexing
-- Optimizes history fetching (ordered by latest first)
CREATE INDEX IF NOT EXISTS idx_ai_history_user_id ON public.ai_chat_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_history_school_id ON public.ai_chat_history(school_id);

-- 3. Security (Row Level Security)
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users see their own history, Principals see their school's audit logs
DROP POLICY IF EXISTS "AI History Access Policy" ON public.ai_chat_history;
CREATE POLICY "AI History Access Policy" ON public.ai_chat_history FOR ALL 
USING (
  user_id = auth.uid() 
  OR (public.get_my_role() = 'principal' AND school_id = public.get_my_school_id())
  OR (public.get_my_role() = 'system_admin')
);

-- 4. Enable Realtime (For instant sync in the chat UI)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'ai_chat_history') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE ai_chat_history;
  END IF;
END $$;

-- 5. Final Notification
NOTIFY pgrst, 'reload schema';
