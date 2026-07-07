-- Annual fee structure update
-- Run this in Supabase SQL editor.
-- It stores:
--   Previous Year Due -> previous_dues.amount
--   Annual Fee -> student_fee_structures.annual_fee
--   Annual Bus Fee -> student_fee_structures.annual_bus_fee

ALTER TABLE student_fee_structures
  ADD COLUMN IF NOT EXISTS annual_fee DECIMAL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS annual_bus_fee DECIMAL DEFAULT 0;

-- Backfill annual columns from the legacy columns currently used by the app.
UPDATE student_fee_structures
SET
  annual_fee = COALESCE(annual_fee, monthly_fee, 0),
  annual_bus_fee = COALESCE(annual_bus_fee, bus_fee, 0);

-- Keep legacy and annual columns synced so old app code and new DB names both work.
CREATE OR REPLACE FUNCTION sync_student_annual_fee_columns()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.annual_fee := COALESCE(NEW.annual_fee, NEW.monthly_fee, 0);
    NEW.annual_bus_fee := COALESCE(NEW.annual_bus_fee, NEW.bus_fee, 0);
  ELSE
    IF NEW.monthly_fee IS DISTINCT FROM OLD.monthly_fee THEN
      NEW.annual_fee := COALESCE(NEW.monthly_fee, 0);
    ELSE
      NEW.annual_fee := COALESCE(NEW.annual_fee, OLD.annual_fee, NEW.monthly_fee, 0);
    END IF;

    IF NEW.bus_fee IS DISTINCT FROM OLD.bus_fee THEN
      NEW.annual_bus_fee := COALESCE(NEW.bus_fee, 0);
    ELSE
      NEW.annual_bus_fee := COALESCE(NEW.annual_bus_fee, OLD.annual_bus_fee, NEW.bus_fee, 0);
    END IF;
  END IF;

  NEW.monthly_fee := COALESCE(NEW.annual_fee, 0);
  NEW.bus_fee := COALESCE(NEW.annual_bus_fee, 0);
  NEW.practical_fee := COALESCE(NEW.practical_fee, 0);
  NEW.building_fee := COALESCE(NEW.building_fee, 0);
  NEW.electric_fee := COALESCE(NEW.electric_fee, 0);
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_student_annual_fee_columns ON student_fee_structures;
CREATE TRIGGER trg_sync_student_annual_fee_columns
BEFORE INSERT OR UPDATE ON student_fee_structures
FOR EACH ROW
EXECUTE FUNCTION sync_student_annual_fee_columns();

-- Helpful view for reports: Previous Year Due + Annual Fee + Annual Bus Fee.
CREATE OR REPLACE VIEW student_annual_fee_totals AS
SELECT
  sfs.school_id,
  sfs.student_id,
  COALESCE(pd.amount, 0) AS previous_year_due,
  COALESCE(sfs.annual_fee, sfs.monthly_fee, 0) AS annual_fee,
  COALESCE(sfs.annual_bus_fee, sfs.bus_fee, 0) AS annual_bus_fee,
  COALESCE(pd.amount, 0)
    + COALESCE(sfs.annual_fee, sfs.monthly_fee, 0)
    + COALESCE(sfs.annual_bus_fee, sfs.bus_fee, 0) AS total_annual_payable
FROM student_fee_structures sfs
LEFT JOIN previous_dues pd
  ON pd.student_id = sfs.student_id
 AND pd.school_id = sfs.school_id;

-- Ensure realtime is enabled for the two tables used by the fee total.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'student_fee_structures'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.student_fee_structures;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'previous_dues'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.previous_dues;
  END IF;
END $$;

-- Example per-student upsert query:
-- Replace values before running.
/*
WITH target AS (
  SELECT
    'SCHOOL_UUID_HERE'::uuid AS school_id,
    'STUDENT_UUID_HERE'::uuid AS student_id,
    0::decimal AS previous_year_due,
    0::decimal AS annual_fee,
    0::decimal AS annual_bus_fee
)
INSERT INTO previous_dues (school_id, student_id, amount, updated_at)
SELECT school_id, student_id, previous_year_due, NOW()
FROM target
ON CONFLICT (student_id)
DO UPDATE SET amount = EXCLUDED.amount, updated_at = NOW();

WITH target AS (
  SELECT
    'SCHOOL_UUID_HERE'::uuid AS school_id,
    'STUDENT_UUID_HERE'::uuid AS student_id,
    0::decimal AS annual_fee,
    0::decimal AS annual_bus_fee
)
INSERT INTO student_fee_structures (
  school_id,
  student_id,
  annual_fee,
  annual_bus_fee,
  monthly_fee,
  bus_fee,
  practical_fee,
  building_fee,
  electric_fee,
  updated_at
)
SELECT
  school_id,
  student_id,
  annual_fee,
  annual_bus_fee,
  annual_fee,
  annual_bus_fee,
  0,
  0,
  0,
  NOW()
FROM target
ON CONFLICT (student_id)
DO UPDATE SET
  annual_fee = EXCLUDED.annual_fee,
  annual_bus_fee = EXCLUDED.annual_bus_fee,
  monthly_fee = EXCLUDED.monthly_fee,
  bus_fee = EXCLUDED.bus_fee,
  practical_fee = 0,
  building_fee = 0,
  electric_fee = 0,
  updated_at = NOW();
*/
