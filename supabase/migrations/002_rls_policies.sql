ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT
  USING (id = auth.uid() OR public.current_user_role() = 'ADMIN');

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY shops_select_public_approved_or_owner_admin ON public.shops
  FOR SELECT
  USING (
    status = 'APPROVED'
    OR owner_id = auth.uid()
    OR public.current_user_role() = 'ADMIN'
  );

CREATE POLICY shops_insert_owner_pending ON public.shops
  FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND public.current_user_role() = 'SHOP'
    AND status = 'PENDING'
  );

CREATE POLICY shops_update_owner_or_admin ON public.shops
  FOR UPDATE
  USING (owner_id = auth.uid() OR public.current_user_role() = 'ADMIN')
  WITH CHECK (
    public.current_user_role() = 'ADMIN'
    OR (owner_id = auth.uid() AND status = (SELECT status FROM public.shops WHERE id = shops.id))
  );

CREATE POLICY listings_select_live_or_owner_admin ON public.listings
  FOR SELECT
  USING (
    (
      is_active = true
      AND EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id = listings.shop_id AND s.status = 'APPROVED'
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = listings.shop_id AND s.owner_id = auth.uid()
    )
    OR public.current_user_role() = 'ADMIN'
  );

CREATE POLICY listings_insert_approved_shop_only ON public.listings
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = listings.shop_id
        AND s.owner_id = auth.uid()
        AND s.status = 'APPROVED'
    )
  );

CREATE POLICY listings_update_owner_approved_only ON public.listings
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = listings.shop_id AND s.owner_id = auth.uid()
    )
    OR public.current_user_role() = 'ADMIN'
  )
  WITH CHECK (
    public.current_user_role() = 'ADMIN'
    OR EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = listings.shop_id
        AND s.owner_id = auth.uid()
        AND (listings.is_active = false OR s.status = 'APPROVED')
    )
  );

CREATE POLICY listings_delete_owner_or_admin ON public.listings
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = listings.shop_id AND s.owner_id = auth.uid()
    )
    OR public.current_user_role() = 'ADMIN'
  );

CREATE POLICY orders_select_participant_or_admin ON public.orders
  FOR SELECT
  USING (
    customer_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = orders.shop_id AND s.owner_id = auth.uid()
    )
    OR public.current_user_role() = 'ADMIN'
  );

CREATE POLICY orders_no_direct_insert ON public.orders
  FOR INSERT
  WITH CHECK (false);

CREATE POLICY orders_no_direct_update ON public.orders
  FOR UPDATE
  USING (public.current_user_role() = 'ADMIN');

CREATE POLICY audit_logs_admin_only ON public.audit_logs
  FOR SELECT
  USING (public.current_user_role() = 'ADMIN');
