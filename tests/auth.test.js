import test from "node:test";
import assert from "node:assert/strict";

import {
  getLegacyUserId,
  getUserStorageKeys,
  mapAuthUser,
  normalizeEmail,
  validateSignUpInput,
} from "../src/utils/auth.js";

test("sign-up input is normalized and validated", () => {
  assert.deepEqual(
    validateSignUpInput({
      fullName: "  Ada Example ",
      businessName: "",
      email: " ADA@EXAMPLE.COM ",
      password: "secret123",
    }),
    {
      fullName: "Ada Example",
      businessName: "My Business",
      email: "ada@example.com",
      password: "secret123",
    }
  );

  assert.throws(
    () =>
      validateSignUpInput({
        fullName: "",
        businessName: "Shop",
        email: "ada@example.com",
        password: "secret123",
      }),
    /full name/
  );
  assert.throws(
    () =>
      validateSignUpInput({
        fullName: "Ada",
        businessName: "Shop",
        email: "invalid",
        password: "secret123",
      }),
    /valid email/
  );
  assert.throws(
    () =>
      validateSignUpInput({
        fullName: "Ada",
        businessName: "Shop",
        email: "ada@example.com",
        password: "short",
      }),
    /at least 6/
  );
});

test("auth users are mapped without exposing auth metadata", () => {
  assert.deepEqual(
    mapAuthUser({
      id: "user-1",
      email: "ada@example.com",
      created_at: "2026-12-05T00:00:00Z",
      user_metadata: {
        full_name: "Ada Example",
        business_name: "Example Shop",
        private_field: "not copied",
      },
    }),
    {
      id: "user-1",
      fullName: "Ada Example",
      businessName: "Example Shop",
      email: "ada@example.com",
      createdAt: "2026-12-05T00:00:00Z",
    }
  );
  assert.equal(mapAuthUser(null), null);
  assert.equal(normalizeEmail(" ADA@EXAMPLE.COM "), "ada@example.com");
});

test("legacy local accounts are matched by email without using stored credentials", () => {
  const values = new Map([
    [
      "zyledger-users",
      JSON.stringify([
        {
          id: "legacy-user",
          email: "Owner@Example.com",
          passwordHash: "must-not-be-read",
        },
      ]),
    ],
  ]);
  const storage = {
    getItem(key) {
      return values.get(key) || null;
    },
  };

  assert.equal(getLegacyUserId(" owner@example.com ", storage), "legacy-user");
  assert.equal(getLegacyUserId("other@example.com", storage), null);
});

test("legacy ledger keys are copied forward without replacing their source", () => {
  const values = new Map([
    [
      "zyledger-users",
      JSON.stringify([{ id: "legacy-user", email: "owner@example.com" }]),
    ],
    ["zyledger-legacy-business-new-user", "business-1"],
    ["zyledger-transactions-legacy-user", '[{"id":"local-1"}]'],
    ["zyledger-accounts-legacy-user", '[{"id":"main"}]'],
  ]);
  const storage = {
    getItem(key) {
      return values.get(key) || null;
    },
  };

  const keys = getUserStorageKeys(
    "new-user",
    "business-1",
    "legacy-user",
    storage
  );

  assert.equal(keys.transactions, "zyledger-transactions-legacy-user");
  assert.equal(keys.legacyAccounts, "zyledger-accounts-legacy-user");
  assert.equal(values.get("zyledger-transactions-legacy-user"), '[{"id":"local-1"}]');
});
