import test from "node:test";
import assert from "node:assert/strict";

import {
  getCurrentSession,
  getUserStorageKeys,
  login,
  logout,
  signUp,
  updateSessionBusinessName,
} from "../src/utils/auth.js";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

test("signUp creates hashed user, sets session, and prevents duplicate emails", async () => {
  const storage = createMemoryStorage();

  const user = await signUp(
    {
      fullName: "Kabir Zylani",
      businessName: "Zylani Goods",
      email: "Kabir@Example.com",
      password: "secret123",
    },
    storage
  );

  assert.equal(user.email, "kabir@example.com");
  assert.equal(user.businessName, "Zylani Goods");
  assert.equal(getCurrentSession(storage)?.id, user.id);

  await assert.rejects(
    () =>
      signUp(
        {
          fullName: "Duplicate",
          businessName: "Other",
          email: "kabir@example.com",
          password: "secret123",
        },
        storage
      ),
    /already exists/
  );
});

test("login validates credentials and logout clears session", async () => {
  const storage = createMemoryStorage();

  const created = await signUp(
    {
      fullName: "Kabir Zylani",
      businessName: "Zyledger Shop",
      email: "owner@zyledger.app",
      password: "mypassword",
    },
    storage
  );

  logout(storage);
  assert.equal(getCurrentSession(storage), null);

  await assert.rejects(
    () => login({ email: "owner@zyledger.app", password: "wrong" }, storage),
    /Invalid email or password/
  );

  const loggedIn = await login(
    { email: "owner@zyledger.app", password: "mypassword" },
    storage
  );
  assert.equal(loggedIn.id, created.id);
  assert.equal(getCurrentSession(storage)?.email, "owner@zyledger.app");
});

test("first signUp migrates legacy ledgerly data into user-scoped storage", async () => {
  const storage = createMemoryStorage();
  storage.setItem(
    "ledgerly-transactions",
    JSON.stringify([{ id: "t1", type: "income", amount: 500, date: "2026-12-01" }])
  );

  const user = await signUp(
    {
      fullName: "Kabir",
      businessName: "My Shop",
      email: "kabir@shop.com",
      password: "password123",
    },
    storage
  );

  const keys = getUserStorageKeys(user.id);
  const migrated = JSON.parse(storage.getItem(keys.transactions));
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].id, "t1");

  const updated = updateSessionBusinessName(user.id, "Renamed Shop", storage);
  assert.equal(updated.businessName, "Renamed Shop");
  assert.equal(getCurrentSession(storage)?.businessName, "Renamed Shop");
});
