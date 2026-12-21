export const CONTACT_KINDS = ["customer", "supplier", "both"];

const CONTACT_KIND_SET = new Set(CONTACT_KINDS);

/**
 * Validates and converts an app contact object into a Supabase business_contacts row.
 */
export function toDatabaseContact(contact, businessId, userId) {
  const id = String(contact?.id || "").trim();
  const name = String(contact?.name || "").trim();
  const kind = CONTACT_KIND_SET.has(contact?.kind) ? contact.kind : "customer";
  const phone = String(contact?.phone || "").trim();
  const note = String(contact?.note || "").trim();

  if (!id || id.length > 120) {
    throw new Error("Contact ID must be between 1 and 120 characters.");
  }
  if (!name || name.length > 120) {
    throw new Error("Enter a contact name of 1 to 120 characters.");
  }
  if (!businessId || !userId) {
    throw new Error("A signed-in user and active business are required.");
  }

  return {
    business_id: businessId,
    id,
    name,
    kind,
    phone,
    note,
    created_by: userId,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Maps a Supabase business_contacts row into the app's contact shape.
 */
export function fromDatabaseContact(row) {
  return {
    id: row.id,
    name: row.name || "",
    kind: CONTACT_KIND_SET.has(row.kind) ? row.kind : "customer",
    phone: row.phone || "",
    note: row.note || "",
  };
}
