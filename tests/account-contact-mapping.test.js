import test from "node:test";
import assert from "node:assert/strict";

import { fromDatabaseAccount, toDatabaseAccount } from "../src/utils/accounts.js";
import { fromDatabaseContact, toDatabaseContact } from "../src/utils/contacts.js";

test("accounts round-trip between app and database shapes", () => {
  const record = toDatabaseAccount(
    {
      id: "main",
      name: "  Zenith Business Bank  ",
      type: "Bank",
      openingBalance: "25000.5",
    },
    "business-1",
    "user-1"
  );

  assert.equal(record.business_id, "business-1");
  assert.equal(record.id, "main");
  assert.equal(record.name, "Zenith Business Bank");
  assert.equal(record.account_type, "Bank");
  assert.equal(record.opening_balance, 25000.5);
  assert.equal(record.created_by, "user-1");

  assert.deepEqual(fromDatabaseAccount(record), {
    id: "main",
    name: "Zenith Business Bank",
    type: "Bank",
    openingBalance: 25000.5,
  });
});

test("account mapping rejects empty names and invalid opening balances", () => {
  assert.throws(
    () =>
      toDatabaseAccount(
        { id: "main", name: "   ", type: "Bank", openingBalance: 0 },
        "business-1",
        "user-1"
      ),
    /account name/
  );

  assert.throws(
    () =>
      toDatabaseAccount(
        { id: "main", name: "Main", type: "Cash", openingBalance: "not-a-number" },
        "business-1",
        "user-1"
      ),
    /Opening balance/
  );
});

test("contacts round-trip between app and database shapes", () => {
  const record = toDatabaseContact(
    {
      id: "contact-1",
      name: "  Ade Stores  ",
      kind: "both",
      phone: " +2348000000000 ",
      note: " Pays monthly ",
    },
    "business-1",
    "user-1"
  );

  assert.equal(record.business_id, "business-1");
  assert.equal(record.id, "contact-1");
  assert.equal(record.name, "Ade Stores");
  assert.equal(record.kind, "both");
  assert.equal(record.phone, "+2348000000000");
  assert.equal(record.note, "Pays monthly");

  assert.deepEqual(fromDatabaseContact(record), {
    id: "contact-1",
    name: "Ade Stores",
    kind: "both",
    phone: "+2348000000000",
    note: "Pays monthly",
  });
});

test("contact mapping rejects empty names and normalizes unknown kinds", () => {
  assert.throws(
    () =>
      toDatabaseContact(
        { id: "contact-1", name: "", kind: "customer" },
        "business-1",
        "user-1"
      ),
    /contact name/
  );

  const record = toDatabaseContact(
    { id: "contact-2", name: "Vendor", kind: "unknown" },
    "business-1",
    "user-1"
  );
  assert.equal(record.kind, "customer");
});
