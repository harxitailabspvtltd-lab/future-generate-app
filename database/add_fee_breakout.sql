-- Add fee_breakout column to fees table
ALTER TABLE IF EXISTS public.fees ADD COLUMN IF NOT EXISTS fee_breakout JSONB;
