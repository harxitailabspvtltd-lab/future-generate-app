-- ====================================================================================
-- Future Generate School (F.G.S): ULTRA BACKEND CONSOLIDATED UPDATES
-- Includes: Student Tracking, Class Mgmt, Exam (50+), Fees (40+), Transport (20+), 
-- Library (20+), Lab (10+), AI Systems, and Communication.
-- ====================================================================================

-- 1. EXTENDED CLASS MANAGEMENT (Subject Groups)
CREATE TABLE IF NOT EXISTS subject_groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  group_name TEXT NOT NULL, -- e.g., 'Science', 'Commerce', 'Humanities'
  subjects TEXT[] NOT NULL, -- Array of subjects
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE classes ADD COLUMN IF NOT EXISTS subject_group_id UUID REFERENCES subject_groups(id);

-- 2. ADVANCED EXAM & RESULT (Board Results)
CREATE TABLE IF NOT EXISTS board_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) NOT NULL,
  student_id UUID REFERENCES students(id) NOT NULL,
  board_name TEXT NOT NULL, -- e.g., 'CBSE', 'ICSE'
  exam_year INTEGER NOT NULL,
  roll_no TEXT NOT NULL,
  total_marks DECIMAL,
  percentage DECIMAL,
  grade TEXT,
  result_file_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, board_name, exam_year)
);

-- 3. ADVANCED FEES (Discounts)
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS discount_amount DECIMAL DEFAULT 0;
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS discount_reason TEXT;

-- 4. RE-VALIDATE CORE MODULES (Ensure all tables from previous steps exist)

-- [TRANSOPRT]
CREATE TABLE IF NOT EXISTS transport_routes (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, route_name TEXT NOT NULL, start_point TEXT, end_point TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS transport_stops (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, route_id UUID REFERENCES transport_routes(id) ON DELETE CASCADE, stop_name TEXT NOT NULL, arrival_time_morning TIME, arrival_time_evening TIME, monthly_fee DECIMAL DEFAULT 0, lat DECIMAL(10, 8), lng DECIMAL(11, 8), created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS transport_vehicles (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, vehicle_no TEXT NOT NULL, capacity INTEGER NOT NULL, model TEXT, gps_device_id TEXT, status TEXT DEFAULT 'Active', created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, vehicle_no));
CREATE TABLE IF NOT EXISTS transport_drivers (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, staff_id UUID REFERENCES profiles(id) NOT NULL, license_no TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(staff_id));
CREATE TABLE IF NOT EXISTS transport_assignments (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE CASCADE, route_id UUID REFERENCES transport_routes(id) ON DELETE CASCADE, driver_id UUID REFERENCES transport_drivers(id), created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(vehicle_id));
CREATE TABLE IF NOT EXISTS transport_gps_logs (vehicle_id UUID PRIMARY KEY REFERENCES transport_vehicles(id) ON DELETE CASCADE, school_id UUID REFERENCES schools(id) NOT NULL, lat DECIMAL(10, 8) NOT NULL, lng DECIMAL(11, 8) NOT NULL, speed DECIMAL, last_updated TIMESTAMPTZ DEFAULT NOW());

-- [LIBRARY]
CREATE TABLE IF NOT EXISTS books (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, title TEXT NOT NULL, author TEXT NOT NULL, isbn TEXT, category TEXT, total_copies INTEGER DEFAULT 1, available_copies INTEGER DEFAULT 1, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS book_copies (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, book_id UUID REFERENCES books(id) ON DELETE CASCADE, barcode TEXT NOT NULL, status TEXT DEFAULT 'Available', created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, barcode));
CREATE TABLE IF NOT EXISTS library_transactions (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, book_copy_id UUID REFERENCES book_copies(id) NOT NULL, student_id UUID REFERENCES students(id), teacher_id UUID REFERENCES profiles(id), issue_date DATE DEFAULT CURRENT_DATE, due_date DATE NOT NULL, return_date DATE, fine_amount DECIMAL DEFAULT 0, status TEXT DEFAULT 'Issued', created_at TIMESTAMPTZ DEFAULT NOW());

-- [LAB]
CREATE TABLE IF NOT EXISTS labs (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, lab_name TEXT NOT NULL, lab_type TEXT, capacity INTEGER, location TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, lab_name));
CREATE TABLE IF NOT EXISTS lab_inventory (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, lab_id UUID REFERENCES labs(id) ON DELETE CASCADE, item_name TEXT NOT NULL, total_quantity INTEGER DEFAULT 0, available_quantity INTEGER DEFAULT 0, status TEXT DEFAULT 'Functional', created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS lab_schedules (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, lab_id UUID REFERENCES labs(id) ON DELETE CASCADE, class_id UUID REFERENCES classes(id) NOT NULL, teacher_id UUID REFERENCES profiles(id) NOT NULL, subject TEXT NOT NULL, schedule_date DATE NOT NULL, start_time TIME NOT NULL, end_time TIME NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());

-- [HOSTEL]
CREATE TABLE IF NOT EXISTS hostels (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, hostel_name TEXT NOT NULL, hostel_type TEXT, warden_name TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(school_id, hostel_name));
CREATE TABLE IF NOT EXISTS hostel_rooms (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, hostel_id UUID REFERENCES hostels(id) ON DELETE CASCADE, room_no TEXT NOT NULL, capacity INTEGER NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(hostel_id, room_no));
CREATE TABLE IF NOT EXISTS hostel_enrollment (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, student_id UUID REFERENCES students(id) NOT NULL, hostel_id UUID REFERENCES hostels(id) NOT NULL, room_id UUID REFERENCES hostel_rooms(id) NOT NULL, status TEXT DEFAULT 'Active', created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(student_id));

-- [COMMUNICATION]
CREATE TABLE IF NOT EXISTS school_notices (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, target_audience TEXT NOT NULL, priority TEXT DEFAULT 'Normal', created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS notification_logs (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, type TEXT NOT NULL, message TEXT NOT NULL, status TEXT DEFAULT 'Sent', created_at TIMESTAMPTZ DEFAULT NOW());

-- [AI]
CREATE TABLE IF NOT EXISTS ai_student_insights (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) NOT NULL, student_id UUID REFERENCES students(id) ON DELETE CASCADE, risk_level TEXT, dropout_probability DECIMAL, weak_subjects TEXT[], last_analyzed_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(student_id));
CREATE TABLE IF NOT EXISTS ai_chat_history (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL, user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL, message TEXT NOT NULL, response TEXT NOT NULL, moderation_status TEXT DEFAULT 'Normal', reported_to_principal BOOLEAN DEFAULT FALSE, role TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());

-- ENABLE RLS & POLICIES (Consolidated)
ALTER TABLE subject_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_history ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    -- SUBJECT GROUPS
    DROP POLICY IF EXISTS "Subject Groups Access" ON subject_groups;
    CREATE POLICY "Subject Groups Access" ON subject_groups FOR ALL USING (school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid);

    -- BOARD RESULTS
    DROP POLICY IF EXISTS "Board Results Access" ON board_results;
    CREATE POLICY "Board Results Access" ON board_results FOR ALL USING (school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid);

    -- AI HISTORY
    DROP POLICY IF EXISTS "AI History Access" ON ai_chat_history;
    CREATE POLICY "AI History Access" ON ai_chat_history FOR ALL 
    USING (user_id = auth.uid() OR school_id = (auth.jwt()->'user_metadata'->>'school_id')::uuid);

EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ENABLE REALTIME (Consolidated)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'subject_groups') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE subject_groups;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'board_results') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE board_results;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'ai_chat_history') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE ai_chat_history;
  END IF;
END $$;

