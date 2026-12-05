const USERS_KEY = "zyledger-users";
const SESSION_KEY = "zyledger-session";

function getStorage(storage) {
  return storage || globalThis.localStorage;
}

function readJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `user-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function hashPassword(password, salt) {
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
  }
  throw new Error("Web Crypto API is unavailable in this environment.");
}

function sanitizeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    businessName: user.businessName,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function getUserStorageKeys(userId) {
  return {
    transactions: `zyledger-transactions-${userId}`,
    accounts: `zyledger-accounts-${userId}`,
    contacts: `zyledger-contacts-${userId}`,
    settings: `zyledger-settings-${userId}`,
  };
}

function migrateLegacyDataIfFirstUser(storage, userId) {
  const keys = getUserStorageKeys(userId);
  const legacyPairs = [
    ["ledgerly-transactions", keys.transactions],
    ["ledgerly-accounts", keys.accounts],
    ["ledgerly-settings", keys.settings],
  ];

  for (const [oldKey, newKey] of legacyPairs) {
    const legacyRaw = storage.getItem(oldKey);
    if (legacyRaw && !storage.getItem(newKey)) {
      storage.setItem(newKey, legacyRaw);
    }
  }
}

export async function signUp(
  { fullName, businessName, email, password },
  storageOverride
) {
  const storage = getStorage(storageOverride);
  const cleanName = String(fullName || "").trim();
  const cleanBusiness = String(businessName || "").trim() || "My Business";
  const cleanEmail = normalizeEmail(email);

  if (!cleanName) {
    throw new Error("Please enter your full name.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const users = readJson(storage, USERS_KEY, []);
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error("An account with this email already exists.");
  }

  const salt = createId();
  const passwordHash = await hashPassword(password, salt);
  const userRecord = {
    id: createId(),
    fullName: cleanName,
    businessName: cleanBusiness,
    email: cleanEmail,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  if (users.length === 0) {
    migrateLegacyDataIfFirstUser(storage, userRecord.id);
  }

  storage.setItem(USERS_KEY, JSON.stringify([...users, userRecord]));
  const sessionUser = sanitizeUser(userRecord);
  storage.setItem(SESSION_KEY, JSON.stringify(sessionUser));

  return sessionUser;
}

export async function login({ email, password }, storageOverride) {
  const storage = getStorage(storageOverride);
  const cleanEmail = normalizeEmail(email);

  if (!cleanEmail || !password) {
    throw new Error("Please enter both email and password.");
  }

  const users = readJson(storage, USERS_KEY, []);
  const found = users.find((u) => u.email === cleanEmail);

  if (!found) {
    throw new Error("Invalid email or password.");
  }

  const candidateHash = await hashPassword(password, found.salt);
  if (candidateHash !== found.passwordHash) {
    throw new Error("Invalid email or password.");
  }

  const sessionUser = sanitizeUser(found);
  storage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
  return sessionUser;
}

export function logout(storageOverride) {
  const storage = getStorage(storageOverride);
  storage.removeItem(SESSION_KEY);
}

export function getCurrentSession(storageOverride) {
  const storage = getStorage(storageOverride);
  const session = readJson(storage, SESSION_KEY, null);
  if (!session || !session.id) return null;

  const users = readJson(storage, USERS_KEY, []);
  const validUser = users.find((u) => u.id === session.id);
  return validUser ? sanitizeUser(validUser) : null;
}

export function updateSessionBusinessName(userId, businessName, storageOverride) {
  const storage = getStorage(storageOverride);
  const cleanBusiness = String(businessName || "").trim() || "My Business";
  const users = readJson(storage, USERS_KEY, []);

  const updatedUsers = users.map((user) =>
    user.id === userId ? { ...user, businessName: cleanBusiness } : user
  );
  storage.setItem(USERS_KEY, JSON.stringify(updatedUsers));

  const session = readJson(storage, SESSION_KEY, null);
  if (session && session.id === userId) {
    const nextSession = { ...session, businessName: cleanBusiness };
    storage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    return nextSession;
  }
  return session;
}
