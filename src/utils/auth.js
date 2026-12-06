import { getSupabaseClient } from "../lib/supabase.js";

export function getUserStorageKeys(
  userId,
  businessId,
  legacyUserId = null,
  storage = globalThis.localStorage
) {
  const legacyBusinessId = businessId
    ? storage?.getItem(`zyledger-legacy-business-${userId}`)
    : null;
  const sourceUserId = legacyUserId || userId;
  const scopedKey = (name) =>
    businessId
      ? `zyledger-${name}-${userId}-${businessId}`
      : `zyledger-${name}-${userId}`;
  const legacyKey = (name) => {
    if (legacyBusinessId !== businessId) return undefined;
    const userKey = `zyledger-${name}-${sourceUserId}`;
    if (storage?.getItem(userKey)) return userKey;
    if (
      legacyUserId &&
      isFirstLegacyUser(legacyUserId, storage) &&
      (name === "accounts" || name === "settings")
    ) {
      return `ledgerly-${name}`;
    }
    return undefined;
  };
  const localTransactionKey = `zyledger-transactions-${sourceUserId}`;
  const legacyTransactionsKey =
    legacyUserId &&
    isFirstLegacyUser(legacyUserId, storage) &&
    !storage?.getItem(localTransactionKey)
      ? "ledgerly-transactions"
      : undefined;

  return {
    transactions:
      legacyTransactionsKey &&
      storage?.getItem(legacyTransactionsKey)
        ? legacyTransactionsKey
        : localTransactionKey,
    accounts: scopedKey("accounts"),
    contacts: scopedKey("contacts"),
    settings: scopedKey("settings"),
    legacyAccounts: legacyKey("accounts"),
    legacyContacts: legacyKey("contacts"),
    legacySettings: legacyKey("settings"),
  };
}

function readLegacyUsers(storage = globalThis.localStorage) {
  const raw = storage?.getItem("zyledger-users");
  if (!raw) return [];
  try {
    const users = JSON.parse(raw);
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

function isFirstLegacyUser(userId, storage = globalThis.localStorage) {
  return readLegacyUsers(storage)[0]?.id === userId;
}

export function getLegacyUserId(email, storage) {
  const cleanEmail = normalizeEmail(email);
  return (
    readLegacyUsers(storage).find(
      (user) => normalizeEmail(user.email) === cleanEmail
    )
      ?.id || null
  );
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function validateSignUpInput({ fullName, businessName, email, password }) {
  const cleanName = String(fullName || "").trim();
  const cleanBusiness = String(businessName || "").trim() || "My Business";
  const cleanEmail = normalizeEmail(email);

  if (!cleanName) throw new Error("Please enter your full name.");
  if (cleanName.length > 120) {
    throw new Error("Your name must be 120 characters or fewer.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (cleanBusiness.length > 120) {
    throw new Error("Business names must be 120 characters or fewer.");
  }
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  return {
    fullName: cleanName,
    businessName: cleanBusiness,
    email: cleanEmail,
    password,
  };
}

export function mapAuthUser(user) {
  if (!user?.id) return null;
  return {
    id: user.id,
    fullName: user.user_metadata?.full_name || "",
    businessName: user.user_metadata?.business_name || "",
    email: user.email || "",
    createdAt: user.created_at || "",
  };
}

export async function getCurrentSession() {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;
  return mapAuthUser(data.session?.user);
}

export function subscribeToAuthChanges(callback) {
  const { data } = getSupabaseClient().auth.onAuthStateChange((event, session) => {
    callback(mapAuthUser(session?.user), event);
  });
  return () => data.subscription.unsubscribe();
}

export async function signUp(input) {
  const validated = validateSignUpInput(input);
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: validated.email,
    password: validated.password,
    options: {
      data: {
        full_name: validated.fullName,
        business_name: validated.businessName,
      },
    },
  });

  if (error) throw error;
  if (!data.user) throw new Error("Supabase did not return the registered user.");

  return {
    user: mapAuthUser(data.user),
    session: data.session,
  };
}

export async function login({ email, password }) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || typeof password !== "string" || !password) {
    throw new Error("Please enter both email and password.");
  }

  const { data, error } = await getSupabaseClient().auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error) throw error;
  if (!data.user) throw new Error("Supabase did not return the signed-in user.");
  return mapAuthUser(data.user);
}

export async function logout() {
  const { error } = await getSupabaseClient().auth.signOut();
  if (error) throw error;
}

export async function sendPasswordRecovery(email) {
  const cleanEmail = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  const { error } = await getSupabaseClient().auth.resetPasswordForEmail(
    cleanEmail,
    { redirectTo: window.location.origin }
  );
  if (error) throw error;
}

export async function updatePassword(password) {
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const { error } = await getSupabaseClient().auth.updateUser({ password });
  if (error) throw error;
}
