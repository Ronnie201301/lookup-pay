-- ============================================================
-- LookUp Directory: pivot from POS to business directory
-- ============================================================

-- Products: add is_published flag + multiple images support
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS images       JSONB    DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS whatsapp     TEXT,
  ADD COLUMN IF NOT EXISTS phone        TEXT;

-- Allow public (anon) to read published products
CREATE POLICY IF NOT EXISTS "Public can read published products" ON public.products
  FOR SELECT TO anon
  USING (is_published = true AND is_active = true);

-- Allow public (anon) to read enterprise profiles
CREATE POLICY IF NOT EXISTS "Public can read enterprises" ON public.enterprises
  FOR SELECT TO anon
  USING (true);
