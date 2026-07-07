-- Add identity and demographic fields used by the student admission form.
-- Safe to run more than once on an existing Supabase database.

ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhar_card_number TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS pen_number TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS caste_category TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS religion TEXT;
