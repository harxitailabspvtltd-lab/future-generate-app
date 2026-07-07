-- Future Generate School (F.G.S)
-- CONSOLIDATED FEES & SIGNATURES DATABASE SETUP (IDEMPOTENT VERSION)
-- This script ensures all fee tables, realtime, and Principal signature logic are correctly initialized.

-- 1. Ensure Profiles has Signature Column
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS signature TEXT;

-- 2. Fee Categories Table (If missing)
CREATE TABLE IF NOT EXISTS fee_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  category_name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Fee Types Table (If missing)
CREATE TABLE IF NOT EXISTS fee_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  amount DECIMAL NOT NULL,
  frequency TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Student Fee Structures Table
CREATE TABLE IF NOT EXISTS student_fee_structures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  monthly_fee DECIMAL DEFAULT 0,
  practical_fee DECIMAL DEFAULT 0,
  building_fee DECIMAL DEFAULT 0,
  electric_fee DECIMAL DEFAULT 0,
  bus_fee DECIMAL DEFAULT 0,
  discount_amount DECIMAL NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  discount_reason TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 5. Previous Dues Table
CREATE TABLE IF NOT EXISTS previous_dues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 6. Fees Table with Auto Receipt Generation
CREATE TABLE IF NOT EXISTS fees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  receipt_no TEXT UNIQUE,
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'Online', 'Credit', 'Scholarship', 'Waiver')),
  status TEXT DEFAULT 'paid' CHECK (status IN ('paid', 'pending', 'cancelled')),
  remarks TEXT,
  fee_breakout JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Fee Installments Table
CREATE TABLE IF NOT EXISTS fee_installments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL,
  paid_amount DECIMAL DEFAULT 0,
  due_date DATE,
  status TEXT DEFAULT 'Unpaid' CHECK (status IN ('Paid', 'Unpaid', 'Partially Paid')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Receipt Number Sequence & Function
CREATE SEQUENCE IF NOT EXISTS receipt_no_seq;

CREATE OR REPLACE FUNCTION generate_receipt_no() 
RETURNS TRIGGER AS $$
DECLARE
  v_school_code TEXT;
BEGIN
  IF NEW.receipt_no IS NULL THEN
    SELECT school_code INTO v_school_code FROM schools WHERE id = NEW.school_id;
    NEW.receipt_no := COALESCE(v_school_code, 'FGS') || '-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('receipt_no_seq')::TEXT, 5, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 9. Trigger for Auto Receipt Number
DROP TRIGGER IF EXISTS trg_generate_receipt_no ON fees;
CREATE TRIGGER trg_generate_receipt_no
BEFORE INSERT ON fees
FOR EACH ROW
EXECUTE FUNCTION generate_receipt_no();

-- 10. Enable Realtime for all Fee Tables
DO $$ 
BEGIN
  -- Fees
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'fees') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE fees;
  END IF;
  
  -- Installments
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'fee_installments') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE fee_installments;
  END IF;

  -- Structures
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'student_fee_structures') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE student_fee_structures;
  END IF;

  -- Previous Dues
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'previous_dues') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE previous_dues;
  END IF;
END $$;

-- 11. Principal Signature Fetch Policy (Ensure public read for signatures on receipts)
DROP POLICY IF EXISTS "Public Profile Signatures" ON profiles;
CREATE POLICY "Public Profile Signatures" ON profiles
FOR SELECT USING (true); -- Allows anyone (especially for receipts) to read signature field

-- 12. Ensure Row Level Security is Enabled
ALTER TABLE fee_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE previous_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_installments ENABLE ROW LEVEL SECURITY;

-- 13. Basic Tenant Policies (Fixing already exists error)
DROP POLICY IF EXISTS "Fee Categories Tenant Policy" ON fee_categories;
CREATE POLICY "Fee Categories Tenant Policy" ON fee_categories FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Fee Types Tenant Policy" ON fee_types;
CREATE POLICY "Fee Types Tenant Policy" ON fee_types FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Student Fee Structures Tenant Policy" ON student_fee_structures;
CREATE POLICY "Student Fee Structures Tenant Policy" ON student_fee_structures FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Previous Dues Tenant Policy" ON previous_dues;
CREATE POLICY "Previous Dues Tenant Policy" ON previous_dues FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Fees Tenant Policy" ON fees;
CREATE POLICY "Fees Tenant Policy" ON fees FOR ALL USING (school_id = public.get_my_school_id());

DROP POLICY IF EXISTS "Fee Installments Tenant Policy" ON fee_installments;
CREATE POLICY "Fee Installments Tenant Policy" ON fee_installments FOR ALL USING (school_id = public.get_my_school_id());
