ALTER TABLE public.inquiry_items
  ADD COLUMN dimension_length numeric,
  ADD COLUMN dimension_width numeric,
  ADD COLUMN dimension_height numeric,
  ADD COLUMN dimension_unit text,
  ADD COLUMN dimensions_unknown boolean NOT NULL DEFAULT false;
