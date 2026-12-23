import test from "node:test";
import assert from "node:assert/strict";

import {
  buildLedgerContext,
  formatZaybotInvokeError,
  normalizeTransactionDraft,
  parseZaybotResponse,
} from "../src/utils/zaybot.js";

test("buildLedgerContext summarizes balances, unpaid totals, and recent transactions", () => {
  const context = buildLedgerContext({
    businessName: "Zylani Ventures",
    currency: "NGN",
    accounts: [
      { id: "main", name: "Main Business Account", type: "Bank", openingBalance: 10000 },
      { id: "cash", name: "Petty Cash", type: "Cash", openingBalance: 2000 },
    ],
    contacts: [{ id: "ade", name: "Ade Stores", kind: "customer", phone: "0800" }],
    transactions: [
      {
        id: "t1",
        type: "income",
        description: "Wholesale order",
        amount: 5000,
        category: "Sales",
        accountId: "main",
        contactId: "ade",
        date: "2026-12-20",
        status: "unpaid",
      },
      {
        id: "t2",
        type: "expense",
        description: "Fuel",
        amount: 1500,
        category: "Transport",
        accountId: "cash",
        date: "2026-12-21",
        status: "paid",
        paymentMethod: "cash",
      },
    ],
    today: "2026-12-21",
  });

  assert.equal(context.businessName, "Zylani Ventures");
  assert.equal(context.cashBalance, 10500);
  assert.equal(context.outstanding.owedToYou, 5000);
  assert.equal(context.contacts[0].owedToYou, 5000);
  assert.equal("phone" in context.contacts[0], false);
  assert.equal(context.recentTransactions[0].description, "Fuel");
  assert.equal(context.recentTransactions[1].contact, "Ade Stores");
});

test("normalizeTransactionDraft matches account, contact, category, and payment method", () => {
  const draft = normalizeTransactionDraft(
    {
      type: "income",
      description: "  Catering invoice  ",
      amount: "45000",
      category: "sale",
      accountName: "zenith",
      contactName: "Ade Stores",
      status: "paid",
      paymentMethod: "bank transfer",
      date: "2026-12-21",
    },
    {
      accounts: [
        { id: "main", name: "Main Cash" },
        { id: "bank-1", name: "Zenith Business Bank" },
      ],
      contacts: [{ id: "c-1", name: "Ade Stores" }],
      incomeCategories: ["Sales", "Services"],
      expenseCategories: ["Supplies", "Transport"],
      today: "2026-12-21",
    }
  );

  assert.deepEqual(draft, {
    type: "income",
    description: "Catering invoice",
    amount: "45000",
    category: "Sales",
    accountId: "bank-1",
    toAccountId: "",
    date: "2026-12-21",
    status: "paid",
    contactId: "c-1",
    paymentMethod: "transfer",
    reference: "",
  });
});

test("normalizeTransactionDraft keeps transfer targets distinct and falls back when single account", () => {
  const twoAccounts = [
    { id: "main", name: "Main Bank" },
    { id: "cash", name: "Petty Cash" },
  ];
  const transfer = normalizeTransactionDraft(
    {
      type: "transfer",
      description: "Move to petty cash",
      amount: 5000,
      accountId: "main",
      toAccountId: "main",
      status: "unpaid",
    },
    { accounts: twoAccounts, today: "2026-12-21" }
  );

  assert.equal(transfer.type, "transfer");
  assert.equal(transfer.accountId, "main");
  assert.equal(transfer.toAccountId, "cash");
  assert.equal(transfer.status, "paid");
  assert.equal(transfer.category, "Transfer");

  const singleAccount = normalizeTransactionDraft(
    {
      type: "transfer",
      description: "Move funds",
      amount: 1000,
    },
    { accounts: [{ id: "main", name: "Main Bank" }], today: "2026-12-21" }
  );
  assert.equal(singleAccount.type, "expense");
});

test("parseZaybotResponse validates reply, draft, navigation, and follow-ups", () => {
  const result = parseZaybotResponse(
    {
      reply: "Your net profit this month is 35,000 NGN.",
      navigateTo: "Reports",
      suggestedFollowUps: ["Show top expenses", "Who owes me?", "Extra 1", "Extra 2"],
      draft: {
        type: "expense",
        description: "Diesel",
        amount: 12000,
      },
    },
    {
      accounts: [{ id: "main", name: "Main Bank" }],
      contacts: [],
      expenseCategories: ["Transport", "Supplies"],
      today: "2026-12-21",
    }
  );

  assert.equal(result.reply, "Your net profit this month is 35,000 NGN.");
  assert.equal(result.navigateTo, "Reports");
  assert.equal(result.suggestedFollowUps.length, 3);
  assert.equal(result.draft.category, "Transport");
  assert.equal(result.draft.amount, "12000");

  assert.throws(() => parseZaybotResponse({}), /without a message/);
});

test("formatZaybotInvokeError distinguishes network errors, provider 404 details, and gateway 404", () => {
  const fetchMsg = formatZaybotInvokeError({
    errorName: "FunctionsFetchError",
    errorMessage: "Failed to send a request to the Edge Function",
    causeMessage: "Failed to fetch",
  });
  assert.match(fetchMsg, /Could not reach Zaybot/);
  assert.doesNotMatch(fetchMsg, /not deployed yet/);

  const providerMsg = formatZaybotInvokeError({
    errorName: "FunctionsHttpError",
    status: 502,
    responseBody: {
      error: "Zaybot AI provider returned 404.",
      detail: "Model not found",
    },
  });
  assert.equal(providerMsg, "Zaybot AI provider returned 404. (Model not found)");

  const gateway404 = formatZaybotInvokeError({
    errorName: "FunctionsHttpError",
    status: 404,
    responseText: "Not Found",
  });
  assert.match(gateway404, /HTTP 404/);
});
