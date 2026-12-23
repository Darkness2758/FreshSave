CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('CUSTOMER', 'SHOP', 'ADMIN');
CREATE TYPE shop_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE order_status AS ENUM ('RESERVED', 'PICKED_UP', 'NO_SHOW', 'CANCELLED');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  role user_role NOT NULL DEFAULT 'CUSTOMER',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('BAKERY', 'CAFE', 'RESTAURANT', 'SWEET_SHOP')),
  description text NOT NULL DEFAULT '',
  address text NOT NULL,
  neighborhood text NOT NULL DEFAULT 'Ballygunge, Kolkata',
  fssai_number text NOT NULL UNIQUE CHECK (fssai_number ~ '^\d{14}$'),
  status shop_status NOT NULL DEFAULT 'PENDING',
  rejection_reason text,
  logo_url text,
  closing_time text NOT NULL DEFAULT '22:00',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (category IN ('SURPRISE_BAG', 'BAKERY', 'CAFE', 'RESTAURANT', 'SWEET_SHOP')),
  is_surprise_bag boolean NOT NULL DEFAULT false,
  allergens text[] NOT NULL DEFAULT '{}',
  is_veg boolean NOT NULL DEFAULT true,
  original_price_paise integer NOT NULL CHECK (original_price_paise > 0),
  discounted_price_paise integer NOT NULL CHECK (discounted_price_paise > 0 AND discounted_price_paise < original_price_paise),
  quantity_total integer NOT NULL CHECK (quantity_total > 0),
  quantity_available integer NOT NULL CHECK (quantity_available >= 0 AND quantity_available <= quantity_total),
  pickup_start timestamptz NOT NULL,
  pickup_end timestamptz NOT NULL CHECK (pickup_end > pickup_start),
  use_by_time timestamptz NOT NULL CHECK (use_by_time >= pickup_end),
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE RESTRICT,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_paise integer NOT NULL CHECK (unit_price_paise > 0),
  total_amount_paise integer NOT NULL CHECK (total_amount_paise > 0),
  original_total_paise integer NOT NULL CHECK (original_total_paise > 0),
  commission_paise integer NOT NULL CHECK (commission_paise >= 0),
  shop_earnings_paise integer NOT NULL CHECK (shop_earnings_paise >= 0),
  pickup_code text NOT NULL UNIQUE,
  status order_status NOT NULL DEFAULT 'RESERVED',
  payment_method text NOT NULL DEFAULT 'DEMO',
  pickup_window_start timestamptz NOT NULL,
  pickup_window_end timestamptz NOT NULL,
  verified_at timestamptz,
  verified_by_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_listings_shop_id ON public.listings(shop_id);
CREATE INDEX idx_listings_active_pickup ON public.listings(is_active, pickup_end);
CREATE INDEX idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX idx_orders_shop_id ON public.orders(shop_id);
CREATE INDEX idx_orders_status_window ON public.orders(status, pickup_window_end);

CREATE OR REPLACE FUNCTION public.reserve_listing(p_listing_id uuid, p_quantity integer)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_listing public.listings%ROWTYPE;
  v_shop public.shops%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_code text;
  v_total integer;
  v_original_total integer;
  v_commission integer;
  v_earnings integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;

  SELECT * INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found';
  END IF;

  SELECT * INTO v_shop
  FROM public.shops
  WHERE id = v_listing.shop_id;

  IF v_shop.status <> 'APPROVED' THEN
    RAISE EXCEPTION 'Shop is not approved';
  END IF;

  IF NOT v_listing.is_active OR v_listing.pickup_end <= now() OR v_listing.use_by_time <= now() THEN
    RAISE EXCEPTION 'Listing is expired or inactive';
  END IF;

  IF v_listing.quantity_available < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock';
  END IF;

  UPDATE public.listings
  SET quantity_available = quantity_available - p_quantity,
      updated_at = now()
  WHERE id = p_listing_id
    AND quantity_available >= p_quantity;

  v_code := upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
  v_total := v_listing.discounted_price_paise * p_quantity;
  v_original_total := v_listing.original_price_paise * p_quantity;
  v_commission := round(v_total * 0.15);
  v_earnings := v_total - v_commission;

  INSERT INTO public.orders (
    customer_id, shop_id, listing_id, quantity, unit_price_paise,
    total_amount_paise, original_total_paise, commission_paise,
    shop_earnings_paise, pickup_code, status, payment_method,
    pickup_window_start, pickup_window_end
  )
  VALUES (
    auth.uid(), v_listing.shop_id, v_listing.id, p_quantity, v_listing.discounted_price_paise,
    v_total, v_original_total, v_commission,
    v_earnings, v_code, 'RESERVED', 'DEMO',
    v_listing.pickup_start, v_listing.pickup_end
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_pickup_code(p_code text)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shop public.shops%ROWTYPE;
  v_order public.orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_shop
  FROM public.shops
  WHERE owner_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop account required';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE pickup_code = upper(trim(p_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pickup code not found';
  END IF;

  IF v_order.shop_id <> v_shop.id THEN
    RAISE EXCEPTION 'Pickup code belongs to another shop';
  END IF;

  IF v_order.status = 'PICKED_UP' THEN
    RAISE EXCEPTION 'Pickup code already used';
  END IF;

  IF v_order.status = 'NO_SHOW' OR v_order.pickup_window_end < now() THEN
    UPDATE public.orders
    SET status = 'NO_SHOW', updated_at = now()
    WHERE id = v_order.id AND status = 'RESERVED';
    RAISE EXCEPTION 'Pickup window expired';
  END IF;

  UPDATE public.orders
  SET status = 'PICKED_UP',
      verified_at = now(),
      verified_by_id = auth.uid(),
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_expired_no_shows()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.orders
  SET status = 'NO_SHOW', updated_at = now()
  WHERE status = 'RESERVED' AND pickup_window_end < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
