-- Realtime support and indexes for accountant collection metrics.
-- Run once in Supabase SQL Editor for an existing database.

CREATE INDEX IF NOT EXISTS idx_fees_school_created_status
ON public.fees (school_id, created_at DESC, status);

CREATE INDEX IF NOT EXISTS idx_fee_installments_school_status
ON public.fee_installments (school_id, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'fees'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fees;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'fee_installments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fee_installments;
  END IF;
END $$;
