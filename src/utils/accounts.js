export const ACCOUNT_TYPES = ["Bank", "Cash", "Mobile Money", "Other"];

const ACCOUNT_TYPE_SET = new Set(ACCOUNT_TYPES);

/**
 * Validates and converts an app account object into a Supabase business_accounts row.
 */
export function toDatabaseAccount(account, businessId, userId) {
  const id = String(account?.id || "").trim();
  const name = String(account?.name || "").trim();
  const type = ACCOUNT_TYPE_SET.has(account?.type) ? account.type : "Other";
  const openingBalance = Number(account?.openingBalance ?? 0);

  if (!id || id.length > 120) {
    throw new Error("Account ID must be between 1 and 120 characters.");
  }
  if (!name || name.length > 120) {
    throw new Error("Enter an account name of 1 to 120 characters.");
  }
  if (!Number.isFinite(openingBalance)) {
    throw new Error("Opening balance must be a valid number.");
  }
  if (!businessId || !userId) {
    throw new Error("A signed-in user and active business are required.");
  }

  return {
    business_id: businessId,
    id,
    name,
    account_type: type,
    opening_balance: openingBalance,
    created_by: userId,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Maps a Supabase business_accounts row into the app's account shape.
 */
export function fromDatabaseAccount(row) {
  return {
    id: row.id,
    name: row.name || "Account",
    type: ACCOUNT_TYPE_SET.has(row.account_type) ? row.account_type : "Other",
    openingBalance: Number(row.opening_balance ?? 0) || 0,
  };
}
