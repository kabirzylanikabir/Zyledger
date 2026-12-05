import test from "node:test";
import assert from "node:assert/strict";

import {
  computeAccountStats,
  computeMonthlySeries,
  computeTotals,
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
