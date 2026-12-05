import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Download,
  FileText,
  Plus,
  Printer,
} from "lucide-react";

import { paymentMethodLabel } from "../utils/categories";
import { downloadCsv } from "../utils/csv";
import {
  compareRecentMonths,
  isSettled,
  percentChange,
  summarizeByCategory,
} from "../utils/ledger";

function deltaTone(delta, invert) {
  if (!delta) return "flat";
  const improved = invert ? delta < 0 : delta > 0;
  return improved ? "up" : "down";
}

function formatChange(current, previous) {
  const change = percentChange(current, previous);
  if (change === null) return "New";
  const sign = change > 0 ? "+" : "";
  return `${sign}${change.toFixed(1)}%`;
}

function getPeriodDescription(period, today, customStart, customEnd) {
  if (period === "month") {
    const [year, month] = today.split("-").map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }

  if (period === "year") {
    return `Year ${today.slice(0, 4)}`;
  }

  if (period === "custom") {
    if (customStart && customEnd) return `${customStart} to ${customEnd}`;
    if (customStart) return `From ${customStart}`;
    if (customEnd) return `Until ${customEnd}`;
    return "Custom date range";
  }

  return "All recorded transactions";
}

function CategoryBreakdown({
  title,
  emptyText,
  items,
  total,
  barClassName,
  money,
}) {
  return (
    <div className="breakdown-card">
      <div className="breakdown-header">
        <div>
          <h3>{title}</h3>
          <p>{items.length} {items.length === 1 ? "category" : "categories"}</p>
        </div>
        <strong className="breakdown-total">{money(total)}</strong>
      </div>

      {items.length > 0 ? (
        <ul className="breakdown-list">
          {items.map((item) => (
            <li key={item.category} className="breakdown-item">
              <div className="breakdown-row">
                <div>
                  <span className="breakdown-category">{item.category}</span>
                  <small className="breakdown-count">
                    {item.count} {item.count === 1 ? "entry" : "entries"}
                  </small>
                </div>

                <div className="breakdown-values">
                  <strong>{money(item.amount)}</strong>
                  <span>{item.percentage.toFixed(1)}%</span>
                </div>
              </div>

              <div className="breakdown-track">
                <div
                  className={`breakdown-fill ${barClassName}`}
                  style={{ width: `${Math.min(100, item.percentage)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="breakdown-empty">{emptyText}</div>
      )}
    </div>
  );
}

export default function ReportsPage({
  transactions,
  money,
  today,
  onAddTransaction,
}) {
  const [reportPeriod, setReportPeriod] = useState("all");
  const [customStart, setCustomStart] = useState(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);

  const comparison = compareRecentMonths(
    transactions,
    new Date(`${today}T00:00:00`)
  );

  const periodTransactions = [...transactions]
    .filter((transaction) => {
      if (transaction.type === "transfer") return false;
      if (reportPeriod === "all") return true;
      if (reportPeriod === "month") {
        return transaction.date.slice(0, 7) === today.slice(0, 7);
      }
      if (reportPeriod === "year") {
        return transaction.date.slice(0, 4) === today.slice(0, 4);
      }
      if (reportPeriod === "custom") {
        if (customStart && transaction.date < customStart) return false;
        if (customEnd && transaction.date > customEnd) return false;
        return true;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const reportTransactions = periodTransactions.filter(isSettled);
  const unpaidTransactions = periodTransactions.filter((item) => !isSettled(item));

  const incomeTransactions = reportTransactions.filter(
    (item) => item.type === "income"
  );
  const expenseTransactions = reportTransactions.filter(
    (item) => item.type === "expense"
  );

  const reportIncome = incomeTransactions.reduce(
    (total, item) => total + Number(item.amount),
    0
  );
  const reportExpenses = expenseTransactions.reduce(
    (total, item) => total + Number(item.amount),
    0
  );
  const reportProfit = reportIncome - reportExpenses;
  const profitMargin =
    reportIncome > 0 ? ((reportProfit / reportIncome) * 100).toFixed(1) : null;

  const incomeByCategory = summarizeByCategory(incomeTransactions, reportIncome);
  const expenseByCategory = summarizeByCategory(
    expenseTransactions,
    reportExpenses
  );

  const methodItems = reportTransactions.map((item) => ({
    ...item,
    category: paymentMethodLabel(item.paymentMethod),
  }));
  const methodTotal = methodItems.reduce(
    (total, item) => total + Number(item.amount),
    0
  );
  const byPaymentMethod = summarizeByCategory(methodItems, methodTotal);

  const unpaidIncome = unpaidTransactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + Number(item.amount), 0);
  const unpaidExpenses = unpaidTransactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + Number(item.amount), 0);

  const periodLabel = getPeriodDescription(
    reportPeriod,
    today,
    customStart,
    customEnd
  );

  function exportCsv() {
    const rows = [
      ["Zyledger Profit & Loss Statement", periodLabel],
      ["Totals include paid entries only"],
      ["Total Revenue", reportIncome],
      ["Total Expenses", reportExpenses],
      ["Net Profit", reportProfit],
      ["Unpaid income in period", unpaidIncome],
      ["Unpaid expenses in period", unpaidExpenses],
      [],
      ["Date", "Description", "Category", "Status", "Payment method", "Type", "Amount"],
      ...periodTransactions.map((item) => [
        item.date,
        item.description,
        item.category,
        item.status === "unpaid" ? "Unpaid" : "Paid",
        paymentMethodLabel(item.paymentMethod),
        item.type,
        item.amount,
      ]),
    ];

    downloadCsv(`zyledger-pnl-${reportPeriod}-${today}.csv`, rows);
  }

  return (
    <main className="main" id="reports">
      <header className="page-header">
        <div>
          <p className="welcome">Financial Statement</p>
          <h2>Profit &amp; Loss Statement</h2>
          <p className="page-subtitle">{periodLabel}</p>
        </div>

        <div className="report-controls print-hide">
          <div className="report-period">
            <label htmlFor="report-period-select">Period</label>
            <select
              id="report-period-select"
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value)}
            >
              <option value="all">All time</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {reportPeriod === "custom" && (
            <div className="date-range-inputs">
              <input
                type="date"
                aria-label="Start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
              <span>to</span>
              <input
                type="date"
                aria-label="End date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
          )}

          <button
            type="button"
            className="secondary-button"
            onClick={exportCsv}
            disabled={periodTransactions.length === 0}
          >
            <Download size={16} />
            Export CSV
          </button>

          <button
            type="button"
            className="add-button"
            onClick={() => window.print()}
          >
            <Printer size={16} />
            Print
          </button>
        </div>
      </header>

      <section className="comparison report-comparison">
        <div className="section-heading">
          <div>
            <h3>This month vs last month</h3>
            <p>
              Paid activity for {comparison.current.label} against{" "}
              {comparison.previous.label}.
            </p>
          </div>
        </div>
        <div className="comparison-grid">
          {[
            ["Income", comparison.current.income, comparison.previous.income],
            [
              "Expenses",
              comparison.current.expenses,
              comparison.previous.expenses,
              true,
            ],
            ["Profit", comparison.current.profit, comparison.previous.profit],
          ].map(([label, current, previous, invert]) => {
            const delta = current - previous;
            return (
              <div className="compare-card" key={label}>
                <span>{label}</span>
                <strong>{money(current)}</strong>
                <small>
                  {comparison.previous.label}: {money(previous)}
                </small>
                <em className={`compare-delta ${deltaTone(delta, invert)}`}>
                  {formatChange(current, previous)}
                </em>
              </div>
            );
          })}
        </div>
      </section>

      <section className="overview report-summary">
        <div className="stats">
          <div className="stat-card">
            <div className="stat-top">
              <span>Total Revenue</span>
              <ArrowDownRight size={19} />
            </div>
            <h1 className="income-stat">{money(reportIncome)}</h1>
            <small>
              {incomeTransactions.length} paid{" "}
              {incomeTransactions.length === 1 ? "entry" : "entries"}
              {unpaidIncome > 0 ? `. ${money(unpaidIncome)} still unpaid` : ""}
            </small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Total Expenses</span>
              <ArrowUpRight size={19} />
            </div>
            <h1 className="expense-stat">{money(reportExpenses)}</h1>
            <small>
              {expenseTransactions.length} paid{" "}
              {expenseTransactions.length === 1 ? "entry" : "entries"}
              {unpaidExpenses > 0 ? `. ${money(unpaidExpenses)} still unpaid` : ""}
            </small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Net Profit</span>
              <ChartNoAxesCombined size={19} />
            </div>
            <h1 className={reportProfit >= 0 ? "income-stat" : "expense-stat"}>
              {money(reportProfit)}
            </h1>
            <small>
              {profitMargin !== null
                ? `${profitMargin}% profit margin`
                : "No paid revenue in this period"}
            </small>
          </div>
        </div>
      </section>

      <section className="report-breakdowns">
        <CategoryBreakdown
          title="Revenue by Category"
          emptyText="No paid income recorded for this period."
          items={incomeByCategory}
          total={reportIncome}
          barClassName="income-fill"
          money={money}
        />

        <CategoryBreakdown
          title="Expenses by Category"
          emptyText="No paid expenses recorded for this period."
          items={expenseByCategory}
          total={reportExpenses}
          barClassName="expense-fill"
          money={money}
        />

        <CategoryBreakdown
          title="By payment method"
          emptyText="No paid entries in this period."
          items={byPaymentMethod}
          total={methodTotal}
          barClassName="income-fill"
          money={money}
        />
      </section>

      <section className="activity">
        <div className="section-heading">
          <div>
            <h3>Statement entries</h3>
            <p>Transactions included in this reporting period.</p>
          </div>
          <span className="transaction-count">
            {periodTransactions.length}{" "}
            {periodTransactions.length === 1 ? "record" : "records"}
          </span>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>TRANSACTION</th>
                <th>DATE</th>
                <th>CATEGORY</th>
                <th>AMOUNT</th>
                <th>TYPE</th>
              </tr>
            </thead>
            <tbody>
              {periodTransactions.length > 0 ? (
                periodTransactions.map((item) => (
                  <tr key={item.id}>
                    <td className="transaction-name">
                      <strong>{item.description}</strong>
                      {item.status === "unpaid" && (
                        <span className="entry-meta">Unpaid, excluded from totals</span>
                      )}
                    </td>
                    <td>{item.date}</td>
                    <td>{item.category}</td>
                    <td
                      className={
                        item.type === "income"
                          ? "income-amount"
                          : "expense-amount"
                      }
                    >
                      {item.type === "income" ? "+" : "-"}
                      {money(item.amount)}
                    </td>
                    <td>
                      <span className={`type-badge ${item.type}`}>
                        {item.type}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="empty">
                    <div className="empty-icon">
                      <FileText size={23} />
                    </div>
                    <strong>No transactions in this period</strong>
                    <span>
                      Try switching the reporting period or add a new transaction.
                    </span>
                    <button
                      type="button"
                      className="empty-add-button print-hide"
                      onClick={onAddTransaction}
                    >
                      <Plus size={16} />
                      Add transaction
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
