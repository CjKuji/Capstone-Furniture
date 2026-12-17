ALTER TABLE public.furniture
  ADD COLUMN IF NOT EXISTS production_days integer
  CHECK (production_days > 0);
