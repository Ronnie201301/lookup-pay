
-- ============================================================
-- LookUP Pay: Initial schema reconstruction
-- ============================================================

-- Enums
CREATE TYPE public.invoice_status AS ENUM ('draft','sent','confirmed','cancelled','expired');
CREATE TYPE public.receipt_status AS ENUM ('completed','voided','refunded');
CREATE TYPE public.app_role AS ENUM ('admin','moderator','user');

-- ---------- enterprises (tenant; id = auth.users.id) ----------
CREATE TABLE public.enterprises (
  id UUID PRIMARY KEY,
  phone_number TEXT NOT NULL,
  business_name TEXT,
  theme_color TEXT,
  payment_methods_details JSONB,
  tagline TEXT,
  address TEXT,
  category TEXT,
  last_sync_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprises TO authenticated;
GRANT ALL ON public.enterprises TO service_role;
ALTER TABLE public.enterprises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages own enterprise" ON public.enterprises
  FOR ALL TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- ---------- customers ----------
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL,
  name TEXT,
  email TEXT,
  address TEXT,
  first_seen_at TIMESTAMPTZ DEFAULT now(),
  last_seen_at TIMESTAMPTZ DEFAULT now(),
  total_purchases_count INTEGER DEFAULT 0,
  total_purchases_amount NUMERIC DEFAULT 0,
  version INTEGER DEFAULT 1,
  synced_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX customers_enterprise_idx ON public.customers(enterprise_id);
CREATE INDEX customers_phone_idx ON public.customers(enterprise_id, phone_number);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant manages customers" ON public.customers
  FOR ALL TO authenticated USING (enterprise_id = auth.uid()) WITH CHECK (enterprise_id = auth.uid());

-- ---------- products ----------
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  sku TEXT,
  price NUMERIC NOT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER DEFAULT 5,
  is_active BOOLEAN DEFAULT true,
  version INTEGER DEFAULT 1,
  synced_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX products_enterprise_idx ON public.products(enterprise_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant manages products" ON public.products
  FOR ALL TO authenticated USING (enterprise_id = auth.uid()) WITH CHECK (enterprise_id = auth.uid());

-- ---------- receipts ----------
CREATE TABLE public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  receipt_number TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT,
  customer_phone TEXT,
  items JSONB NOT NULL,
  subtotal NUMERIC NOT NULL,
  tax NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  total_amount NUMERIC NOT NULL,
  payment_method_type TEXT NOT NULL,
  payment_method_label TEXT NOT NULL,
  status public.receipt_status DEFAULT 'completed',
  notes TEXT,
  version INTEGER DEFAULT 1,
  synced_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX receipts_enterprise_idx ON public.receipts(enterprise_id);
CREATE INDEX receipts_customer_idx ON public.receipts(customer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipts TO authenticated;
GRANT ALL ON public.receipts TO service_role;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant manages receipts" ON public.receipts
  FOR ALL TO authenticated USING (enterprise_id = auth.uid()) WITH CHECK (enterprise_id = auth.uid());

-- ---------- invoices ----------
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID NOT NULL REFERENCES public.enterprises(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  items JSONB NOT NULL,
  subtotal NUMERIC NOT NULL,
  tax NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  total_amount NUMERIC NOT NULL,
  payment_method_type TEXT,
  payment_method_label TEXT,
  status public.invoice_status DEFAULT 'draft',
  due_date DATE,
  notes TEXT,
  converted_receipt_id UUID REFERENCES public.receipts(id) ON DELETE SET NULL,
  version INTEGER DEFAULT 1,
  synced_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX invoices_enterprise_idx ON public.invoices(enterprise_id);
CREATE INDEX invoices_customer_idx ON public.invoices(customer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant manages invoices" ON public.invoices
  FOR ALL TO authenticated USING (enterprise_id = auth.uid()) WITH CHECK (enterprise_id = auth.uid());

-- ---------- sync_log ----------
CREATE TABLE public.sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enterprise_id UUID REFERENCES public.enterprises(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  record_id UUID,
  operation TEXT NOT NULL,
  conflict_resolution TEXT,
  synced_at TIMESTAMPTZ DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sync_log TO authenticated;
GRANT ALL ON public.sync_log TO service_role;
ALTER TABLE public.sync_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant manages sync log" ON public.sync_log
  FOR ALL TO authenticated USING (enterprise_id = auth.uid()) WITH CHECK (enterprise_id = auth.uid());

-- ============================================================
-- Functions & triggers
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_enterprises_updated BEFORE UPDATE ON public.enterprises
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_receipts_updated BEFORE UPDATE ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_invoices_updated BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.generate_receipt_number(p_enterprise_id uuid)
RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE next_number INTEGER;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(receipt_number FROM 5) AS INTEGER)), 0) + 1
  INTO next_number FROM public.receipts WHERE enterprise_id = p_enterprise_id;
  RETURN 'REC-' || LPAD(next_number::TEXT, 4, '0');
END; $$;

CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_enterprise_id uuid)
RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE next_number INTEGER;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(invoice_number FROM 5) AS INTEGER)), 0) + 1
  INTO next_number FROM public.invoices WHERE enterprise_id = p_enterprise_id;
  RETURN 'INV-' || LPAD(next_number::TEXT, 4, '0');
END; $$;

CREATE OR REPLACE FUNCTION public.assign_receipt_number()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.receipt_number IS NULL OR NEW.receipt_number = '' THEN
    NEW.receipt_number = public.generate_receipt_number(NEW.enterprise_id);
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_receipts_assign_number BEFORE INSERT ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.assign_receipt_number();

CREATE OR REPLACE FUNCTION public.assign_invoice_number()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.invoice_number IS NULL OR NEW.invoice_number = '' THEN
    NEW.invoice_number = public.generate_invoice_number(NEW.enterprise_id);
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_invoices_assign_number BEFORE INSERT ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.assign_invoice_number();

CREATE OR REPLACE FUNCTION public.update_customer_stats()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'completed' AND NEW.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET total_purchases_count = total_purchases_count + 1,
        total_purchases_amount = total_purchases_amount + NEW.total_amount,
        last_seen_at = NEW.created_at,
        version = version + 1
    WHERE id = NEW.customer_id;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_receipts_customer_stats AFTER INSERT ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.update_customer_stats();

CREATE OR REPLACE FUNCTION public.revert_customer_stats()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status = 'completed' AND NEW.status IN ('voided','refunded')
     AND NEW.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET total_purchases_count = GREATEST(total_purchases_count - 1, 0),
        total_purchases_amount = GREATEST(total_purchases_amount - NEW.total_amount, 0),
        version = version + 1
    WHERE id = NEW.customer_id;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_receipts_revert_stats AFTER UPDATE ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.revert_customer_stats();

-- ============================================================
-- user_roles + profiles + has_role + auto-provision trigger
-- ============================================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users view own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins insert roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_seen_at TIMESTAMPTZ DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email) VALUES (NEW.id, NEW.email)
    ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
    ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
