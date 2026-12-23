import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from "./categories.js";
import {
  compareRecentMonths,
  computeAccountStats,
  computeContactBalances,
  computeOutstanding,
  computeTotals,
  isSettled,
  summarizeByCategory,
} from "./ledger.js";

const VALID_PAGES = new Set([
  "Dashboard",
  "Transactions",
  "Reports",
  "Accounts",
  "Contacts",
  "Settings",
]);

const VALID_TYPES = new Set(["income", "expense", "transfer"]);
const VALID_PAYMENT_METHODS = new Set(PAYMENT_METHODS.map((item) => item.id));

function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function matchByIdOrName(value, items, fallbackId = "") {
  const needle = String(value || "").trim().toLowerCase();
  if (!needle) return fallbackId;

  const byId = items.find((item) => String(item.id).toLowerCase() === needle);
  if (byId) return byId.id;

  const byExactName = items.find(
    (item) => String(item.name || "").trim().toLowerCase() === needle
  );
  if (byExactName) return byExactName.id;

  const byPartialName = items.find((item) =>
    String(item.name || "").trim().toLowerCase().includes(needle)
  );
  return byPartialName ? byPartialName.id : fallbackId;
}

function matchCategory(value, allowedCategories) {
  const list = allowedCategories?.length ? allowedCategories : ["Other"];
  const needle = String(value || "").trim().toLowerCase();
  if (!needle) return list[0];

  const exact = list.find((item) => item.toLowerCase() === needle);
  if (exact) return exact;

  const partial = list.find(
    (item) =>
      item.toLowerCase().includes(needle) || needle.includes(item.toLowerCase())
  );
  return partial || list[0];
}

function normalizePaymentMethod(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";
  if (VALID_PAYMENT_METHODS.has(raw)) return raw;
  if (raw.includes("transfer") || raw.includes("bank")) return "transfer";
  if (raw.includes("cash")) return "cash";
  if (raw.includes("pos")) return "pos";
  if (raw.includes("card")) return "card";
  return "";
}

/**
 * Builds a compact, grounded ledger summary for Zaybot without exposing sensitive user metadata.
 */
export function buildLedgerContext({
  businessName,
  currency = "NGN",
  accounts = [],
  contacts = [],
  transactions = [],
  incomeCategories = DEFAULT_INCOME_CATEGORIES,
  expenseCategories = DEFAULT_EXPENSE_CATEGORIES,
  today,
}) {
  const settledTransactions = transactions.filter(isSettled);
  const settledIncome = settledTransactions.filter((item) => item.type === "income");
  const settledExpenses = settledTransactions.filter((item) => item.type === "expense");

  const totals = computeTotals(transactions);
  const outstanding = computeOutstanding(transactions);
  const accountStats = computeAccountStats(accounts, transactions);
  const cashBalance = accountStats.reduce(
    (sum, account) => sum + account.currentBalance,
    0
  );
  const referenceDate = isIsoDate(today)
    ? new Date(`${today}T00:00:00`)
    : new Date();
  const monthComparison = compareRecentMonths(transactions, referenceDate);

  const accountNameById = new Map(accounts.map((acc) => [acc.id, acc.name]));
  const contactNameById = new Map(contacts.map((item) => [item.id, item.name]));

  const recentTransactions = [...transactions]
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, 35)
    .map((item) => ({
      date: item.date,
      type: item.type,
      description: item.description,
      amount: Number(item.amount),
      category: item.category,
      status: item.type === "transfer" ? "paid" : item.status === "unpaid" ? "unpaid" : "paid",
      account: accountNameById.get(item.accountId) || item.accountId,
      ...(item.type === "transfer" && item.toAccountId
        ? { toAccount: accountNameById.get(item.toAccountId) || item.toAccountId }
        : {}),
      ...(item.contactId
        ? { contact: contactNameById.get(item.contactId) || item.contactId }
        : {}),
      ...(item.paymentMethod ? { paymentMethod: item.paymentMethod } : {}),
      ...(item.reference ? { reference: item.reference } : {}),
    }));

  return {
    businessName: businessName || "My Business",
    currency,
    today: isIsoDate(today) ? today : new Date().toISOString().slice(0, 10),
    cashBalance,
    totalPaidIncome: totals.totalIncome,
    totalPaidExpenses: totals.totalExpenses,
    netPaidProfit: totals.balance,
    outstanding,
    monthComparison,
    accounts: accountStats.map((acc) => ({
      id: acc.id,
      name: acc.name,
      type: acc.type,
      openingBalance: Number(acc.openingBalance || 0),
      currentBalance: acc.currentBalance,
      inflow: acc.inflow,
      outflow: acc.outflow,
    })),
    contacts: computeContactBalances(contacts, transactions).map((contact) => ({
      id: contact.id,
      name: contact.name,
      kind: contact.kind || "customer",
      owedToYou: contact.owedToYou,
      youOwe: contact.youOwe,
      transactionCount: contact.transactionCount,
    })),
    incomeCategories,
    expenseCategories,
    topIncomeCategories: summarizeByCategory(settledIncome, totals.totalIncome).slice(0, 6),
    topExpenseCategories: summarizeByCategory(settledExpenses, totals.totalExpenses).slice(0, 6),
    transactionCount: transactions.length,
    recentTransactions,
  };
}

/**
 * Normalizes a model-suggested transaction draft against the business's accounts, contacts, and categories.
 */
export function normalizeTransactionDraft(
  rawDraft,
  {
    accounts = [],
    contacts = [],
    incomeCategories = DEFAULT_INCOME_CATEGORIES,
    expenseCategories = DEFAULT_EXPENSE_CATEGORIES,
    today,
  } = {}
) {
  if (!rawDraft || typeof rawDraft !== "object") return null;

  let type = VALID_TYPES.has(rawDraft.type) ? rawDraft.type : "expense";
  if (type === "transfer" && accounts.length < 2) {
    type = "expense";
  }

  const defaultAccountId = accounts[0]?.id || "main";
  const accountId = matchByIdOrName(
    rawDraft.accountId || rawDraft.accountName,
    accounts,
    defaultAccountId
  );

  let toAccountId = "";
  if (type === "transfer") {
    const fallbackTarget =
      accounts.find((acc) => acc.id !== accountId)?.id || "";
    const matchedTarget = matchByIdOrName(
      rawDraft.toAccountId || rawDraft.toAccountName,
      accounts,
      fallbackTarget
    );
    toAccountId =
      matchedTarget && matchedTarget !== accountId
        ? matchedTarget
        : fallbackTarget;
  }

  const numericAmount = Number(rawDraft.amount);
  const amount =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? String(numericAmount)
      : "";

  const category =
    type === "transfer"
      ? "Transfer"
      : matchCategory(
          rawDraft.category,
          type === "income" ? incomeCategories : expenseCategories
        );

  const settled = type === "transfer" || rawDraft.status !== "unpaid";
  const status = settled ? "paid" : "unpaid";

  const contactId =
    type === "transfer"
      ? ""
      : matchByIdOrName(rawDraft.contactId || rawDraft.contactName, contacts, "");

  const paymentMethod =
    type !== "transfer" && settled
      ? normalizePaymentMethod(rawDraft.paymentMethod)
      : "";

  const fallbackDate = isIsoDate(today)
    ? today
    : new Date().toISOString().slice(0, 10);
  const date = isIsoDate(rawDraft.date) ? rawDraft.date : fallbackDate;

  const description = String(rawDraft.description || "").trim().slice(0, 500);
  const reference =
    type === "transfer"
      ? ""
      : String(rawDraft.reference || "").trim().slice(0, 120);

  if (!description && !amount) return null;

  return {
    type,
    description: description || (type === "transfer" ? "Account transfer" : ""),
    amount,
    category,
    accountId,
    toAccountId,
    date,
    status,
    contactId,
    paymentMethod,
    reference,
  };
}

/**
 * Validates and normalizes a response payload from the zaybot-chat Edge Function.
 */
export function parseZaybotResponse(payload, contextOptions) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Zaybot returned an empty response.");
  }

  const reply = String(payload.reply || "").trim();
  if (!reply) {
    throw new Error("Zaybot returned a response without a message.");
  }

  const draft = payload.draft
    ? normalizeTransactionDraft(payload.draft, contextOptions)
    : null;

  const navigateTo = VALID_PAGES.has(payload.navigateTo)
    ? payload.navigateTo
    : null;

  const suggestedFollowUps = Array.isArray(payload.suggestedFollowUps)
    ? payload.suggestedFollowUps
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return {
    reply,
    draft,
    navigateTo,
    suggestedFollowUps,
  };
}

/**
 * Formats Supabase Edge Function invocation errors without misclassifying network or provider errors as undeployed functions.
 */
export function formatZaybotInvokeError({
  errorName,
  errorMessage,
  causeMessage,
  status,
  responseBody,
  responseText,
}) {
  if (responseBody && typeof responseBody === "object" && responseBody.error) {
    return responseBody.detail
      ? `${responseBody.error} (${responseBody.detail})`
      : String(responseBody.error);
  }

  if (typeof status === "number") {
    if (status === 404) {
      return "The zaybot-chat Edge Function returned HTTP 404 (function route not found on the configured Supabase project).";
    }
    if (status === 401) {
      return "Your session has expired. Please log out and log back in to use Zaybot.";
    }
    if (status === 403) {
      return "You do not have permission to access Zaybot for this business.";
    }
    const cleanText = String(responseText || "").trim();
    return cleanText
      ? `Zaybot request failed (HTTP ${status}): ${cleanText.slice(0, 200)}`
      : `Zaybot request failed with HTTP ${status}.`;
  }

  if (errorName === "FunctionsFetchError") {
    const detail = causeMessage && causeMessage !== errorMessage ? ` (${causeMessage})` : "";
    return `Could not reach Zaybot${detail}. Check your internet connection or browser extensions/ad blockers and try again.`;
  }

  if (errorName === "FunctionsRelayError") {
    return "Supabase Edge Function relay error while contacting Zaybot. Please try again.";
  }

  return errorMessage || "Zaybot could not be reached.";
}
