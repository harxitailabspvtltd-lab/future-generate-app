-- AI Chat History Table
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

-- Enable RLS
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "AI History Security" ON public.ai_chat_history;
CREATE POLICY "AI History Security" ON public.ai_chat_history FOR ALL 
USING (
  public.get_my_role() = 'system_admin' 
  OR (user_id = auth.uid())
  OR (public.get_my_role() = 'principal' AND school_id = public.get_my_school_id())
);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE ai_chat_history;
