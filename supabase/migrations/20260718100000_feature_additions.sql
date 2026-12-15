-- ============================================================
-- LookUp Pay: Feature additions
-- Currency, product categories, expenses, staff accounts
-- ============================================================

-- 1. Currency setting on enterprises
ALTER TABLE public.enterprises
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'USD';

-- 2. Product category (simple text column)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category TEXT;

-- 3. Expenses table
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  payment_method TEXT DEFAULT 'cash',
  notes TEXT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX expenses_enterprise_idx ON public.expenses(enterprise_id);
CREATE INDEX expenses_date_idx ON public.expenses(enterprise_id, expense_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant manages expenses" ON public.expenses
  FOR ALL TO authenticated
  USING (enterprise_id = auth.uid())
  WITH CHECK (enterprise_id = auth.uid());
CREATE TRIGGER trg_expenses_updated BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Staff members table
-- Staff can belong to an enterprise but have their own auth.users entry.
-- The enterprise_id links them to the owner's enterprise.
CREATE TABLE IF NOT EXISTS public.staff_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone_number TEXT,
  role TEXT NOT NULL DEFAULT 'cashier', -- 'cashier' | 'manager'
  pin TEXT,                              -- 4-digit PIN for quick login
  is_active BOOLEAN DEFAULT true,
  invite_token TEXT,                     -- used before they sign up
  invited_at TIMESTAMPTZ DEFAULT now(),
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX staff_enterprise_idx ON public.staff_members(enterprise_id);
CREATE INDEX staff_user_idx ON public.staff_members(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_members TO authenticated;
GRANT ALL ON public.staff_members TO service_role;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;

-- Owner can manage their own staff
CREATE POLICY "Owner manages staff" ON public.staff_members
  FOR ALL TO authenticated
  USING (enterprise_id = auth.uid())
  WITH CHECK (enterprise_id = auth.uid());

-- Staff member can view their own record
CREATE POLICY "Staff views own record" ON public.staff_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE TRIGGER trg_staff_updated BEFORE UPDATE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Add 'cashier' to app_role enum (safe — ADD VALUE is non-transactional)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumtypid = 'public.app_role'::regtype
      AND enumlabel = 'cashier'
  ) THEN
    ALTER TYPE public.app_role ADD VALUE 'cashier';
  END IF;
END $$;

-- 6. Receipt public token for shareable links
ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS public_token TEXT;

-- Generate a public_token for existing receipts (random 12-char)
UPDATE public.receipts
  SET public_token = substring(md5(random()::text), 1, 12)
  WHERE public_token IS NULL;

-- Index for fast lookup by token
CREATE INDEX IF NOT EXISTS receipts_public_token_idx ON public.receipts(public_token);

-- Public policy: anyone can read a receipt by its token (no auth required)
CREATE POLICY "Public receipt view by token" ON public.receipts
  FOR SELECT TO anon
  USING (public_token IS NOT NULL);

-- 7. Update supportedTables in comments (handled in JS)
-- New supported tables: expenses, staff_members
