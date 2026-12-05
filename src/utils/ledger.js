export function isSettled(item) {
  if (!item || item.type === "transfer") return true;
  return item.status !== "unpaid";
}

export function computeTotals(transactions) {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const item of transactions) {
    if (!isSettled(item)) continue;
    if (item.type === "income") {
      totalIncome += Number(item.amount);
    } else if (item.type === "expense") {
      totalExpenses += Number(item.amount);
    }
  }

  return {
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
  };
}

export function computeMonthlySeries(
  transactions,
  referenceDate = new Date(),
  months = 6
) {
  return Array.from({ length: months }, (_, index) => {
    const monthDate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - (months - 1 - index),
      1
    );

    const key = `${monthDate.getFullYear()}-${String(
      monthDate.getMonth() + 1
    ).padStart(2, "0")}`;

    let income = 0;
    let expenses = 0;

    for (const item of transactions) {
      if (!isSettled(item) || !item.date.startsWith(key)) continue;
      if (item.type === "income") income += Number(item.amount);
      if (item.type === "expense") expenses += Number(item.amount);
    }

    return {
      key,
      label: monthDate.toLocaleDateString("en-US", { month: "short" }),
      income,
      expenses,
    };
  });
}

export function summarizeByCategory(items, total) {
  const grouped = new Map();

  for (const item of items) {
    const existing = grouped.get(item.category) || {
      category: item.category,
      amount: 0,
      count: 0,
    };
    existing.amount += Number(item.amount);
    existing.count += 1;
    grouped.set(item.category, existing);
  }

  return [...grouped.values()]
    .sort((a, b) => b.amount - a.amount)
    .map((entry) => ({
      ...entry,
      percentage: total > 0 ? (entry.amount / total) * 100 : 0,
    }));
}

export function computeAccountStats(accounts, transactions) {
  const defaultAccountId = accounts[0]?.id || "main";

  return accounts.map((account) => {
    let inflow = 0;
    let outflow = 0;
    let transactionCount = 0;

    for (const item of transactions) {
      const sourceId = item.accountId || defaultAccountId;
      const isSource = sourceId === account.id;
      const isTarget = item.type === "transfer" && item.toAccountId === account.id;

      if (isSource || isTarget) {
        transactionCount += 1;
      }

      const value = Number(item.amount);
      const settled = isSettled(item);
      if (item.type === "income" && isSource && settled) inflow += value;
      if (item.type === "expense" && isSource && settled) outflow += value;
      if (item.type === "transfer") {
        if (isTarget) inflow += value;
        if (isSource) outflow += value;
      }
    }

    const currentBalance = Number(account.openingBalance || 0) + inflow - outflow;

    return {
      ...account,
      inflow,
      outflow,
      currentBalance,
      transactionCount,
    };
  });
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(date) {
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function sumSettledMonth(transactions, key) {
  let income = 0;
  let expenses = 0;

  for (const item of transactions) {
    if (!isSettled(item) || !String(item.date || "").startsWith(key)) continue;
    if (item.type === "income") income += Number(item.amount);
    if (item.type === "expense") expenses += Number(item.amount);
  }

  return { income, expenses, profit: income - expenses };
}

export function compareRecentMonths(transactions, referenceDate = new Date()) {
  const currentDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    1
  );
  const previousDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() - 1,
    1
  );

  return {
    current: {
      key: monthKey(currentDate),
      label: monthLabel(currentDate),
      ...sumSettledMonth(transactions, monthKey(currentDate)),
    },
    previous: {
      key: monthKey(previousDate),
      label: monthLabel(previousDate),
      ...sumSettledMonth(transactions, monthKey(previousDate)),
    },
  };
}

export function percentChange(current, previous) {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function computeOutstanding(transactions) {
  let owedToYou = 0;
  let youOwe = 0;
  let unpaidCount = 0;

  for (const item of transactions) {
    if (item.status !== "unpaid") continue;
    unpaidCount += 1;
    if (item.type === "income") owedToYou += Number(item.amount);
    if (item.type === "expense") youOwe += Number(item.amount);
  }

  return { owedToYou, youOwe, unpaidCount };
}

export function computeContactBalances(contacts, transactions) {
  return contacts.map((contact) => {
    let owedToYou = 0;
    let youOwe = 0;
    let transactionCount = 0;

    for (const item of transactions) {
      if (item.contactId !== contact.id) continue;
      transactionCount += 1;
      if (item.status !== "unpaid") continue;
      if (item.type === "income") owedToYou += Number(item.amount);
      if (item.type === "expense") youOwe += Number(item.amount);
    }

    return {
      ...contact,
      owedToYou,
      youOwe,
      transactionCount,
    };
  });
}
