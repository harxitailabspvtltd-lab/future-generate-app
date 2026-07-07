-- Website Management Tables
CREATE TABLE IF NOT EXISTS website_welcome_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  image_url TEXT NOT NULL,
  heading TEXT,
  sub_heading TEXT,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS website_gallery (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  event_name TEXT NOT NULL,
  image_url TEXT NOT NULL,
  heading TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add is_live_on_website to profiles if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'profiles' AND COLUMN_NAME = 'is_live_on_website') THEN
    ALTER TABLE profiles ADD COLUMN is_live_on_website BOOLEAN DEFAULT false;
  END IF;
END $$;

-- Enable RLS
ALTER TABLE website_welcome_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_gallery ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Website Welcome Images Access" ON website_welcome_images FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

CREATE POLICY "Website Gallery Access" ON website_gallery FOR ALL USING (
  public.get_my_role() = 'system_admin'
  OR (school_id = public.get_my_school_id() AND public.is_fully_authorized())
);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE website_welcome_images, website_gallery;
