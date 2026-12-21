import { getSupabaseClient } from "../lib/supabase";
import { fromDatabaseAccount, toDatabaseAccount } from "../utils/accounts";

const ACCOUNT_COLUMNS = "id,business_id,name,account_type,opening_balance,created_at";

export function isMissingTableError(error, tableName) {
  const message = error?.message || "";
  return (
    error?.code === "42P01" ||
    error?.code === "PGRST205" ||
    (tableName && message.includes(tableName))
  );
}

/**
 * Lists accounts for a business, returning `{ supported: false }` if the migration hasn't run yet.
 */
export async function listAccounts(businessId) {
  const { data, error } = await getSupabaseClient()
    .from("business_accounts")
    .select(ACCOUNT_COLUMNS)
    .eq("business_id", businessId)
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTableError(error, "business_accounts")) {
      return { supported: false, items: [] };
    }
    throw error;
  }

  return {
    supported: true,
    items: (data || []).map(fromDatabaseAccount),
  };
}

/**
 * Inserts or updates an account in Supabase for the active business.
 */
export async function saveAccount(account, businessId, userId, { isNew = false } = {}) {
  const record = toDatabaseAccount(account, businessId, userId);
  const supabase = getSupabaseClient();

  let query;
  if (isNew) {
    query = supabase.from("business_accounts").insert(record);
  } else {
    const updateRecord = {
      name: record.name,
      account_type: record.account_type,
      opening_balance: record.opening_balance,
      updated_at: record.updated_at,
    };
    query = supabase
      .from("business_accounts")
      .update(updateRecord)
      .eq("business_id", businessId)
      .eq("id", record.id);
  }

  const { data, error } = await query.select(ACCOUNT_COLUMNS).single();
  if (error) throw error;
  return fromDatabaseAccount(data);
}

/**
 * Upserts a list of accounts (used for initial local-to-cloud sync or backup import).
 */
export async function upsertAccounts(accounts, businessId, userId) {
  if (!accounts.length) return [];
  const records = accounts.map((account) =>
    toDatabaseAccount(account, businessId, userId)
  );
  const { data, error } = await getSupabaseClient()
    .from("business_accounts")
    .upsert(records, { onConflict: "business_id,id" })
    .select(ACCOUNT_COLUMNS);

  if (error) throw error;
  return (data || []).map(fromDatabaseAccount);
}

/**
 * Deletes an account from Supabase for the active business.
 */
export async function deleteRemoteAccount(id, businessId) {
  const { error } = await getSupabaseClient()
    .from("business_accounts")
    .delete()
    .eq("business_id", businessId)
    .eq("id", id);

  if (error) throw error;
}
