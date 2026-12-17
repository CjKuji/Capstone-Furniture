ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS budget_preference text,
  ADD COLUMN IF NOT EXISTS desired_completion_date date;

ALTER TABLE public.inquiry_items
  ADD COLUMN IF NOT EXISTS furniture_type text,
  ADD COLUMN IF NOT EXISTS material_preference text,
  ADD COLUMN IF NOT EXISTS color_preference text,
  ADD COLUMN IF NOT EXISTS finish_preference text,
  ADD COLUMN IF NOT EXISTS intended_use text;
