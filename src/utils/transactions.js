const TRANSACTION_TYPES = new Set(["income", "expense", "transfer"]);

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function toDatabaseTransaction(entry, businessId, userId) {
  const description = String(entry.description || "").trim();
  const category = String(entry.category || "").trim();
  const amount = Number(entry.amount);
  const date = String(entry.date || "");

  if (!TRANSACTION_TYPES.has(entry.type)) {
    throw new Error("Choose a valid transaction type.");
  }
  if (!description || description.length > 500) {
    throw new Error("Enter a description of 1 to 500 characters.");
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Transaction amount must be greater than zero.");
  }
  if (!category || category.length > 120) {
    throw new Error("Enter a category of 1 to 120 characters.");
  }
  if (!isValidDate(date)) {
    throw new Error("Choose a valid transaction date.");
  }
  if (!businessId || !userId) {
    throw new Error("A signed-in user and active business are required.");
  }
  if (
    entry.type === "transfer" &&
    (!entry.toAccountId || entry.toAccountId === entry.accountId)
  ) {
    throw new Error("A transfer must use two different accounts.");
  }

  const metadata = {
    status:
      entry.type === "transfer" || entry.status !== "unpaid" ? "paid" : "unpaid",
  };
  for (const key of [
    "accountId",
    "toAccountId",
    "contactId",
    "paymentMethod",
    "reference",
    "_migrationSourceId",
  ]) {
    if (typeof entry[key] === "string" && entry[key]) {
      const metadataKey =
        key === "_migrationSourceId" ? "migrationSourceId" : key;
      metadata[metadataKey] = entry[key];
    }
  }

  return {
    business_id: businessId,
    created_by: userId,
    transaction_type: entry.type,
    amount,
    category,
    description,
    transaction_date: date,
    metadata,
  };
}

export function fromDatabaseTransaction(row) {
  const metadata =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? row.metadata
      : {};

  return {
    id: row.id,
    ...(row.created_by ? { createdBy: row.created_by } : {}),
    type: row.transaction_type,
    amount: Number(row.amount),
    category: row.category || (row.transaction_type === "transfer" ? "Transfer" : "Other"),
    description: row.description || "",
    date: row.transaction_date,
    status: metadata.status === "unpaid" ? "unpaid" : "paid",
    accountId: metadata.accountId || "main",
    ...(metadata.toAccountId ? { toAccountId: metadata.toAccountId } : {}),
    ...(metadata.contactId ? { contactId: metadata.contactId } : {}),
    ...(metadata.paymentMethod ? { paymentMethod: metadata.paymentMethod } : {}),
    ...(metadata.reference ? { reference: metadata.reference } : {}),
    ...(metadata.migrationSourceId
      ? { _migrationSourceId: metadata.migrationSourceId }
      : {}),
  };
}
