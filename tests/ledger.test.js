import test from "node:test";
import assert from "node:assert/strict";

import {
  compareRecentMonths,
  computeAccountStats,
  computeContactBalances,
  computeMonthlySeries,
  computeOutstanding,
  computeTotals,
  percentChange,
  summarizeByCategory,
} from "../src/utils/ledger.js";
import { escapeCsvCell } from "../src/utils/csv.js";
import { formatMoney, getLocalToday } from "../src/utils/formatters.js";

test("computeTotals sums income and expenses and ignores transfers", () => {
  const transactions = [
    { id: "1", type: "income", amount: 50000, date: "2026-12-01" },
    { id: "2", type: "expense", amount: 15000, date: "2026-12-02" },
    { id: "3", type: "transfer", amount: 10000, date: "2026-12-03" },
  ];

  const totals = computeTotals(transactions);
  assert.deepEqual(totals, {
    totalIncome: 50000,
    totalExpenses: 15000,
    balance: 35000,
  });
});

test("computeMonthlySeries aggregates last 6 months accurately", () => {
  const ref = new Date(2026, 11, 5); // Dec 2026
  const transactions = [
    { type: "income", amount: 1200, date: "2026-12-01" },
    { type: "expense", amount: 300, date: "2026-12-02" },
    { type: "income", amount: 800, date: "2026-10-15" },
    { type: "transfer", amount: 500, date: "2026-12-03" },
  ];

  const series = computeMonthlySeries(transactions, ref, 6);
  assert.equal(series.length, 6);
  assert.equal(series[0].key, "2026-07");
  assert.equal(series[3].key, "2026-10");
  assert.equal(series[3].income, 800);
  assert.equal(series[5].key, "2026-12");
  assert.equal(series[5].income, 1200);
  assert.equal(series[5].expenses, 300);
});

test("summarizeByCategory groups, sorts descending, and handles zero total", () => {
  const items = [
    { category: "Supplies", amount: 200 },
    { category: "Rent", amount: 800 },
    { category: "Supplies", amount: 300 },
  ];

  const summary = summarizeByCategory(items, 1300);
  assert.equal(summary[0].category, "Rent");
  assert.equal(summary[0].amount, 800);
  assert.equal(summary[0].count, 1);
  assert.equal(summary[1].category, "Supplies");
  assert.equal(summary[1].amount, 500);
  assert.equal(summary[1].count, 2);

  const zeroSummary = summarizeByCategory(items, 0);
  assert.equal(zeroSummary[0].percentage, 0);
});

test("computeAccountStats tracks opening balances, legacy entries, and transfers", () => {
  const accounts = [
    { id: "main", name: "Main Bank", type: "Bank", openingBalance: 1000 },
    { id: "cash", name: "Petty Cash", type: "Cash", openingBalance: 200 },
  ];
  const transactions = [
    { id: "1", type: "income", amount: 500, date: "2026-12-01" },
    { id: "2", type: "expense", amount: 150, accountId: "cash", date: "2026-12-02" },
    {
      id: "3",
      type: "transfer",
      amount: 300,
      accountId: "main",
      toAccountId: "cash",
      date: "2026-12-03",
    },
  ];

  const stats = computeAccountStats(accounts, transactions);
  assert.equal(stats[0].currentBalance, 1200); // 1000 + 500 - 300
  assert.equal(stats[0].inflow, 500);
  assert.equal(stats[0].outflow, 300);
  assert.equal(stats[1].currentBalance, 350); // 200 + 300 - 150
  assert.equal(stats[1].inflow, 300);
  assert.equal(stats[1].outflow, 150);
});

test("unpaid entries stay out of cash totals and account balances", () => {
  const accounts = [
    { id: "main", name: "Main Bank", type: "Bank", openingBalance: 1000 },
  ];
  const transactions = [
    { id: "1", type: "income", amount: 400, status: "paid", accountId: "main", date: "2026-12-01" },
    { id: "2", type: "income", amount: 250, status: "unpaid", accountId: "main", date: "2026-12-02" },
    { id: "3", type: "expense", amount: 80, status: "unpaid", accountId: "main", date: "2026-12-03" },
  ];

  assert.deepEqual(computeTotals(transactions), {
    totalIncome: 400,
    totalExpenses: 0,
    balance: 400,
  });
  assert.equal(computeAccountStats(accounts, transactions)[0].currentBalance, 1400);
  assert.deepEqual(computeOutstanding(transactions), {
    owedToYou: 250,
    youOwe: 80,
    unpaidCount: 2,
  });
});

test("compareRecentMonths uses settled activity for the current and previous month", () => {
  const transactions = [
    { type: "income", amount: 1000, status: "paid", date: "2026-12-02" },
    { type: "expense", amount: 200, status: "paid", date: "2026-12-04" },
    { type: "income", amount: 500, status: "unpaid", date: "2026-12-05" },
    { type: "income", amount: 300, status: "paid", date: "2026-11-10" },
    { type: "expense", amount: 100, status: "paid", date: "2026-11-11" },
  ];

  const comparison = compareRecentMonths(transactions, new Date(2026, 11, 5));
  assert.equal(comparison.current.label, "Dec 2026");
  assert.equal(comparison.current.income, 1000);
  assert.equal(comparison.current.expenses, 200);
  assert.equal(comparison.current.profit, 800);
  assert.equal(comparison.previous.income, 300);
  assert.equal(comparison.previous.profit, 200);
  assert.equal(percentChange(1000, 300), (700 / 300) * 100);
  assert.equal(percentChange(50, 0), null);
});

test("computeContactBalances keeps unpaid amounts with the right person", () => {
  const contacts = [
    { id: "ade", name: "Ade Stores", kind: "customer" },
  ];
  const transactions = [
    { type: "income", amount: 700, status: "unpaid", contactId: "ade" },
    { type: "income", amount: 200, status: "paid", contactId: "ade" },
    { type: "expense", amount: 50, status: "unpaid", contactId: "other" },
  ];

  const [ade] = computeContactBalances(contacts, transactions);
  assert.equal(ade.owedToYou, 700);
  assert.equal(ade.youOwe, 0);
  assert.equal(ade.transactionCount, 2);
});

test("escapeCsvCell quotes fields and neutralizes formula prefixes", () => {
  assert.equal(escapeCsvCell('Sales, "Q4"'), '"Sales, ""Q4"""');
  assert.equal(escapeCsvCell("=SUM(A1:A2)"), '"\'=SUM(A1:A2)"');
  assert.equal(escapeCsvCell("+100"), '"\'+100"');
});

test("getLocalToday and formatMoney format local dates and currencies", () => {
  assert.equal(getLocalToday(new Date(2026, 0, 9)), "2026-01-09");
  const usd = formatMoney(1250.5, "USD");
  assert.match(usd, /1,250\.50/);
});
