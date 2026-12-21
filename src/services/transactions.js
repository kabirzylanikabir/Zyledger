import { getSupabaseClient } from "../lib/supabase";
import {
  fromDatabaseTransaction,
  toDatabaseTransaction,
} from "../utils/transactions";

const TRANSACTION_COLUMNS =
  "id,business_id,created_by,transaction_type,amount,category,description,transaction_date,metadata,created_at";
const TRANSACTION_PAGE_SIZE = 1000;

function throwTransactionError(error) {
  if (
    error?.code === "42703" ||
    error?.code === "PGRST204" ||
    /metadata|transaction_type_check/i.test(error?.message || "")
  ) {
    throw new Error(
      "The Zyledger database migration is required before transactions can sync. Review and run the SQL in supabase/migrations/20261205200000_zyledger_business_ledger.sql."
    );
  }
  throw error;
}

export async function listTransactions(businessId) {
  const supabase = getSupabaseClient();
  const rows = [];

  for (let from = 0; ; from += TRANSACTION_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("transactions")
      .select(TRANSACTION_COLUMNS)
      .eq("business_id", businessId)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + TRANSACTION_PAGE_SIZE - 1);

    if (error) throwTransactionError(error);
    if (!data?.length) break;

    rows.push(...data);
    if (data.length < TRANSACTION_PAGE_SIZE) break;
  }

  return rows.map(fromDatabaseTransaction);
}

export async function saveTransaction(entry, businessId, userId) {
  const record = toDatabaseTransaction(entry, businessId, userId);
  const supabase = getSupabaseClient();
  let query = supabase.from("transactions");

  if (entry.id) {
    const updateRecord = { ...record };
    delete updateRecord.created_by;
    query = query
      .update(updateRecord)
      .eq("id", entry.id)
      .eq("business_id", businessId);
  } else {
    query = query.insert(record);
  }

  const { data, error } = await query.select(TRANSACTION_COLUMNS).single();
  if (error) throwTransactionError(error);
  return fromDatabaseTransaction(data);
}

export async function deleteTransaction(id, businessId) {
  const { data, error } = await getSupabaseClient()
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("business_id", businessId)
    .select("id");

  if (error) throw error;
  if (!data?.length) {
    throw new Error("Transaction not found or no longer accessible.");
  }
}

export async function deleteBusinessTransactions(businessId, userId) {
  const { error } = await getSupabaseClient()
    .from("transactions")
    .delete()
    .eq("business_id", businessId)
    .eq("created_by", userId);

  if (error) throw error;
}
