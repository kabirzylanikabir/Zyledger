import test from "node:test";
import assert from "node:assert/strict";

import {
  fromDatabaseTransaction,
  toDatabaseTransaction,
} from "../src/utils/transactions.js";

test("transaction records map to business-scoped rows with app details in metadata", () => {
  const record = toDatabaseTransaction(
    {
      type: "expense",
      description: "Office supplies",
      amount: "125.50",
      category: "Supplies",
      date: "2026-12-05",
      status: "unpaid",
      accountId: "cash",
      contactId: "supplier-1",
      reference: "INV-42",
      unexpected: "not persisted",
    },
    "business-1",
    "user-1"
  );

  assert.deepEqual(record, {
    business_id: "business-1",
    created_by: "user-1",
    transaction_type: "expense",
    amount: 125.5,
    category: "Supplies",
    description: "Office supplies",
    transaction_date: "2026-12-05",
    metadata: {
      status: "unpaid",
      accountId: "cash",
      contactId: "supplier-1",
      reference: "INV-42",
    },
  });
});

test("transfers round-trip without entering income or expense totals", () => {
  const record = toDatabaseTransaction(
    {
      type: "transfer",
      description: "Move funds",
      amount: 200,
      category: "Transfer",
      date: "2026-12-05",
      accountId: "cash",
      toAccountId: "bank",
    },
    "business-1",
    "user-1"
  );

  assert.equal(record.transaction_type, "transfer");
  assert.equal(record.metadata.status, "paid");

  assert.deepEqual(
    fromDatabaseTransaction({
      id: "transaction-1",
      created_by: "user-1",
      transaction_type: record.transaction_type,
      amount: record.amount,
      category: record.category,
      description: record.description,
      transaction_date: record.transaction_date,
      metadata: record.metadata,
    }),
    {
      id: "transaction-1",
      createdBy: "user-1",
      type: "transfer",
      amount: 200,
      category: "Transfer",
      description: "Move funds",
      date: "2026-12-05",
      status: "paid",
      accountId: "cash",
      toAccountId: "bank",
    }
  );
});

test("legacy source IDs round-trip for idempotent browser-data migration", () => {
  const record = toDatabaseTransaction(
    {
      type: "income",
      description: "Opening sale",
      amount: 80,
      category: "Sales",
      date: "2026-12-05",
      _migrationSourceId: "old-local-transaction",
    },
    "business-1",
    "user-1"
  );
  const restored = fromDatabaseTransaction({
    id: "database-transaction",
    ...record,
  });

  assert.equal(record.metadata.migrationSourceId, "old-local-transaction");
  assert.equal(restored._migrationSourceId, "old-local-transaction");
});

test("transaction mapping rejects invalid financial values and dates", () => {
  const base = {
    type: "income",
    description: "Sales",
    amount: 100,
    category: "Sales",
    date: "2026-12-05",
  };

  assert.throws(
    () => toDatabaseTransaction({ ...base, amount: 0 }, "business-1", "user-1"),
    /greater than zero/
  );
  assert.throws(
    () =>
      toDatabaseTransaction(
        { ...base, date: "2026-02-31" },
        "business-1",
        "user-1"
      ),
    /valid transaction date/
  );
  assert.throws(
    () =>
      toDatabaseTransaction(
        { ...base, type: "transfer", accountId: "same", toAccountId: "same" },
        "business-1",
        "user-1"
      ),
    /two different accounts/
  );
});
