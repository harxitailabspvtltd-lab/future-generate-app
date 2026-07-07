-- Persistent student-level fee structure discounts.

ALTER TABLE IF EXISTS public.student_fee_structures
  ADD COLUMN IF NOT EXISTS discount_amount DECIMAL NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_reason TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'student_fee_structures_discount_nonnegative'
      AND conrelid = 'public.student_fee_structures'::regclass
  ) THEN
    ALTER TABLE public.student_fee_structures
      ADD CONSTRAINT student_fee_structures_discount_nonnegative CHECK (discount_amount >= 0);
  END IF;
END $$;
