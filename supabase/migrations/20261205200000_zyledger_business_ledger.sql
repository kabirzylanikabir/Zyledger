BEGIN;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_metadata_object_check
  CHECK (jsonb_typeof(metadata) = 'object');

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_metadata_status_check
  CHECK (
    metadata ->> 'status' IS NULL OR
    metadata ->> 'status' = ANY (ARRAY['paid'::text, 'unpaid'::text])
  );

ALTER TABLE public.transactions
  DROP CONSTRAINT transactions_transaction_type_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_transaction_type_check
  CHECK (transaction_type = ANY (ARRAY['income'::text, 'expense'::text, 'transfer'::text]));

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_transfer_accounts_check
  CHECK (
    transaction_type <> 'transfer' OR (
      COALESCE(jsonb_typeof(metadata -> 'accountId') = 'string', false) AND
      COALESCE(jsonb_typeof(metadata -> 'toAccountId') = 'string', false) AND
      metadata ->> 'accountId' <> metadata ->> 'toAccountId'
    )
  );

CREATE FUNCTION public.zyledger_create_business(p_name text, p_currency text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_business_id uuid;
  v_name text := btrim(p_name);
  v_currency text := upper(btrim(p_currency));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to create a business.';
  END IF;

  IF v_name IS NULL OR char_length(v_name) < 1 OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Business name must be between 1 and 120 characters.';
  END IF;

  IF v_currency IS NULL OR v_currency !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'Currency must be a three-letter uppercase code.';
  END IF;

  INSERT INTO public.businesses (name, currency)
  VALUES (v_name, v_currency)
  RETURNING id INTO v_business_id;

  INSERT INTO public.business_members (business_id, user_id, role)
  VALUES (v_business_id, v_user_id, 'owner');

  RETURN v_business_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.zyledger_create_business(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.zyledger_create_business(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.zyledger_create_business(text, text) TO authenticated;

COMMIT;
