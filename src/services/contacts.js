import { getSupabaseClient } from "../lib/supabase";
import { fromDatabaseContact, toDatabaseContact } from "../utils/contacts";
import { isMissingTableError } from "./accounts";

const CONTACT_COLUMNS = "id,business_id,name,kind,phone,note,created_at";

/**
 * Lists contacts for a business, returning `{ supported: false }` if the migration hasn't run yet.
 */
export async function listContacts(businessId) {
  const { data, error } = await getSupabaseClient()
    .from("business_contacts")
    .select(CONTACT_COLUMNS)
    .eq("business_id", businessId)
    .order("name", { ascending: true });

  if (error) {
    if (isMissingTableError(error, "business_contacts")) {
      return { supported: false, items: [] };
    }
    throw error;
  }

  return {
    supported: true,
    items: (data || []).map(fromDatabaseContact),
  };
}

/**
 * Inserts or updates a contact in Supabase for the active business.
 */
export async function saveRemoteContact(contact, businessId, userId, { isNew = false } = {}) {
  const record = toDatabaseContact(contact, businessId, userId);
  const supabase = getSupabaseClient();

  let query;
  if (isNew) {
    query = supabase.from("business_contacts").insert(record);
  } else {
    const updateRecord = {
      name: record.name,
      kind: record.kind,
      phone: record.phone,
      note: record.note,
      updated_at: record.updated_at,
    };
    query = supabase
      .from("business_contacts")
      .update(updateRecord)
      .eq("business_id", businessId)
      .eq("id", record.id);
  }

  const { data, error } = await query.select(CONTACT_COLUMNS).single();
  if (error) throw error;
  return fromDatabaseContact(data);
}

/**
 * Upserts a list of contacts (used for initial local-to-cloud sync or backup import).
 */
export async function upsertContacts(contacts, businessId, userId) {
  if (!contacts.length) return [];
  const records = contacts.map((contact) =>
    toDatabaseContact(contact, businessId, userId)
  );
  const { data, error } = await getSupabaseClient()
    .from("business_contacts")
    .upsert(records, { onConflict: "business_id,id" })
    .select(CONTACT_COLUMNS);

  if (error) throw error;
  return (data || []).map(fromDatabaseContact);
}

/**
 * Deletes a contact from Supabase for the active business.
 */
export async function deleteRemoteContact(id, businessId) {
  const { error } = await getSupabaseClient()
    .from("business_contacts")
    .delete()
    .eq("business_id", businessId)
    .eq("id", id);

  if (error) throw error;
}
