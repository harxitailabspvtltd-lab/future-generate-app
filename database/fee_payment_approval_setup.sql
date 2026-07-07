-- Fee payment approval workflow
-- Run this in Supabase SQL editor before using accountant payment verification.
--
-- Flow:
-- 1. Accountant inserts into fee_payment_approvals with status = pending.
-- 2. Principal/Admin verifies or rejects.
-- 3. Only verified requests are inserted into the real fees table by the app.

CREATE TABLE IF NOT EXISTS fee_payment_approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL NOT NULL CHECK (amount >= 0),
  payment_mode TEXT CHECK (payment_mode IN ('Cash', 'Online', 'Credit', 'Scholarship', 'Waiver')) NOT NULL,
  remarks TEXT,
  fee_breakout JSONB,
  requested_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  rejection_reason TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_payment_approvals_school_status
ON fee_payment_approvals (school_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fee_payment_approvals_student
ON fee_payment_approvals (student_id, created_at DESC);

CREATE OR REPLACE FUNCTION set_fee_payment_approval_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_fee_payment_approval_updated_at ON fee_payment_approvals;
CREATE TRIGGER trg_fee_payment_approval_updated_at
BEFORE UPDATE ON fee_payment_approvals
FOR EACH ROW
EXECUTE FUNCTION set_fee_payment_approval_updated_at();

ALTER TABLE fee_payment_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Fee Payment Approvals Tenant Policy" ON fee_payment_approvals;
CREATE POLICY "Fee Payment Approvals Tenant Policy"
ON fee_payment_approvals
FOR ALL
USING (school_id = public.get_my_school_id())
WITH CHECK (school_id = public.get_my_school_id());

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fee_payment_approvals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fee_payment_approvals;
  END IF;
END $$;

-- Optional audit/report query:
-- SELECT * FROM fee_payment_approvals
-- WHERE school_id = 'SCHOOL_UUID_HERE'
-- ORDER BY created_at DESC;
