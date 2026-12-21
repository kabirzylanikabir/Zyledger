BEGIN;

CREATE TABLE IF NOT EXISTS public.business_accounts (
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  account_type text NOT NULL DEFAULT 'Bank',
  opening_balance numeric NOT NULL DEFAULT 0,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, id),
  CONSTRAINT business_accounts_id_check CHECK (char_length(btrim(id)) BETWEEN 1 AND 120),
  CONSTRAINT business_accounts_name_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT business_accounts_type_check CHECK (
    account_type = ANY (ARRAY['Bank'::text, 'Cash'::text, 'Mobile Money'::text, 'Other'::text])
  )
);

CREATE TABLE IF NOT EXISTS public.business_contacts (
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'customer',
  phone text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, id),
  CONSTRAINT business_contacts_id_check CHECK (char_length(btrim(id)) BETWEEN 1 AND 120),
  CONSTRAINT business_contacts_name_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT business_contacts_kind_check CHECK (
    kind = ANY (ARRAY['customer'::text, 'supplier'::text, 'both'::text])
  )
);

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'businesses_settings_object_check'
  ) THEN
    ALTER TABLE public.businesses
      ADD CONSTRAINT businesses_settings_object_check
      CHECK (jsonb_typeof(settings) = 'object');
  END IF;
END
$$;

ALTER TABLE public.business_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS business_accounts_select_member ON public.business_accounts;
CREATE POLICY business_accounts_select_member ON public.business_accounts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_accounts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_accounts_insert_member ON public.business_accounts;
CREATE POLICY business_accounts_insert_member ON public.business_accounts
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_accounts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_accounts_update_member ON public.business_accounts;
CREATE POLICY business_accounts_update_member ON public.business_accounts
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_accounts.business_id
        AND bm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_accounts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_accounts_delete_member ON public.business_accounts;
CREATE POLICY business_accounts_delete_member ON public.business_accounts
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_accounts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_contacts_select_member ON public.business_contacts;
CREATE POLICY business_contacts_select_member ON public.business_contacts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_contacts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_contacts_insert_member ON public.business_contacts;
CREATE POLICY business_contacts_insert_member ON public.business_contacts
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_contacts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_contacts_update_member ON public.business_contacts;
CREATE POLICY business_contacts_update_member ON public.business_contacts
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_contacts.business_id
        AND bm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_contacts.business_id
        AND bm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS business_contacts_delete_member ON public.business_contacts;
CREATE POLICY business_contacts_delete_member ON public.business_contacts
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = business_contacts.business_id
        AND bm.user_id = auth.uid()
    )
  );

COMMIT;
