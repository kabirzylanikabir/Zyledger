import { getSupabaseClient } from "../lib/supabase";

function isMissingSettingsColumn(error) {
  return (
    (error?.code === "42703" || error?.code === "PGRST204") &&
    /settings/i.test(error?.message || "")
  );
}

export async function listBusinessesForUser(userId) {
  const supabase = getSupabaseClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("business_members")
    .select("business_id, role")
    .eq("user_id", userId);

  if (membershipError) throw membershipError;
  if (!memberships?.length) return [];

  const businessIds = memberships.map((membership) => membership.business_id);
  let { data: businesses, error: businessError } = await supabase
    .from("businesses")
    .select("id, name, currency, settings")
    .in("id", businessIds);

  if (businessError && isMissingSettingsColumn(businessError)) {
    ({ data: businesses, error: businessError } = await supabase
      .from("businesses")
      .select("id, name, currency")
      .in("id", businessIds));
  }

  if (businessError) throw businessError;

  const roles = new Map(
    memberships.map((membership) => [membership.business_id, membership.role])
  );
  return businesses.map((business) => ({
    ...business,
    settings:
      business.settings && typeof business.settings === "object" && !Array.isArray(business.settings)
        ? business.settings
        : undefined,
    role: roles.get(business.id),
  }));
}

export async function createBusiness(name, currency = "NGN", userId) {
  const cleanName = String(name || "").trim();
  const cleanCurrency = String(currency || "").trim().toUpperCase();

  if (!cleanName) throw new Error("Please enter a business name.");
  if (cleanName.length > 120) {
    throw new Error("Business names must be 120 characters or fewer.");
  }
  if (!/^[A-Z]{3}$/.test(cleanCurrency)) {
    throw new Error("Please choose a valid three-letter currency code.");
  }
  if (!userId) throw new Error("A signed-in user is required to create a business.");

  const supabase = getSupabaseClient();
  const { data: businessId, error } = await supabase.rpc(
    "zyledger_create_business",
    {
      p_name: cleanName,
      p_currency: cleanCurrency,
    }
  );

  if (error) {
    if (error.code === "PGRST202") {
      throw new Error(
        "Supabase cannot find the business-creation RPC in its API schema. If the reviewed migration has not been applied, review and apply supabase/migrations/20261205200000_zyledger_business_ledger.sql. If it has, verify this app targets the same project and refresh the PostgREST schema cache. No business was created by this missing-RPC response."
      );
    }
    throw error;
  }
  if (typeof businessId !== "string" || !businessId) {
    throw new Error("Business creation returned an invalid business ID.");
  }

  const businesses = await listBusinessesForUser(userId);
  const createdBusiness = businesses.find((business) => business.id === businessId);
  if (!createdBusiness) {
    throw new Error(
      "The business was created, but it is not visible to your account. Contact support before retrying."
    );
  }
  return createdBusiness;
}

export async function updateBusiness(businessId, { name, currency, settings }) {
  const cleanName = String(name || "").trim();
  const cleanCurrency = String(currency || "").trim().toUpperCase();

  if (!cleanName || cleanName.length > 120) {
    throw new Error("Enter a business name of 1 to 120 characters.");
  }
  if (!/^[A-Z]{3}$/.test(cleanCurrency)) {
    throw new Error("Please choose a valid three-letter currency code.");
  }

  const supabase = getSupabaseClient();
  const updatePayload = {
    name: cleanName,
    currency: cleanCurrency,
    ...(settings && typeof settings === "object" ? { settings } : {}),
  };
  const selectColumns = settings ? "id, name, currency, settings" : "id, name, currency";

  let { data, error } = await supabase
    .from("businesses")
    .update(updatePayload)
    .eq("id", businessId)
    .select(selectColumns)
    .single();

  if (error && settings && isMissingSettingsColumn(error)) {
    ({ data, error } = await supabase
      .from("businesses")
      .update({ name: cleanName, currency: cleanCurrency })
      .eq("id", businessId)
      .select("id, name, currency")
      .single());
  }

  if (error) throw error;
  return data;
}
