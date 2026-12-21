import { useState } from "react";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";

import ConfirmDialog from "./ConfirmDialog";
import { paymentMethodLabel } from "../utils/categories";
import {
  compareRecentMonths,
  computeMonthlySeries,
  computeOutstanding,
  computeTotals,
  percentChange,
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

export default function DashboardPage({
  transactions,
  contacts,
  cashBalance,
  money,
  notifications,
  hasUnreadNotifications,
  showNotifications,
  onToggleNotifications,
  onCloseNotifications,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onOpenContacts,
}) {
  const [search, setSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDeleteTransaction() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteTransaction(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const { totalIncome, totalExpenses } = computeTotals(transactions);
  const outstanding = computeOutstanding(transactions);
  const comparison = compareRecentMonths(transactions);
  const monthlyData = computeMonthlySeries(transactions);
  const contactNames = new Map(contacts.map((contact) => [contact.id, contact.name]));
  const maxMonthlyValue = Math.max(
    1,
    ...monthlyData.flatMap((month) => [month.income, month.expenses])
  );

  const filteredTransactions = [...transactions]
    .filter((item) =>
      `${item.description} ${item.category}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <main className="main" id="dashboard">
      <header className="topbar">
        <div>
          <p className="welcome">Welcome back,</p>
          <h2>Business Overview</h2>
        </div>

        <div className="top-actions">
          <div className="search-box">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search transactions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="notifications-wrapper">
            <button
              type="button"
              className="icon-button"
              aria-label="Notifications"
              aria-expanded={showNotifications}
              onClick={onToggleNotifications}
            >
              <Bell size={19} />
              {hasUnreadNotifications && <span className="notification-dot" />}
            </button>

            {showNotifications && (
              <div
                className="notifications-popover"
                role="region"
                aria-label="Notifications"
              >
                <div className="notifications-header">
                  <strong>Notifications</strong>
                  <button
                    type="button"
                    className="close-button"
                    onClick={onCloseNotifications}
                    aria-label="Close notifications"
                  >
                    <X size={16} />
                  </button>
                </div>

                {notifications.length > 0 ? (
                  <ul className="notifications-list">
                    {notifications.map((note) => (
                      <li
                        key={note.id}
                        className={`notification-item ${note.tone}`}
                      >
                        <strong>{note.title}</strong>
                        <span>{note.detail}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="notifications-empty">
                    All caught up. Add transactions to see activity alerts.
                  </p>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="add-button"
            onClick={onAddTransaction}
          >
            <Plus size={18} />
            Add transaction
          </button>
        </div>
      </header>

      <section className="overview" id="overview">
        <div className="section-heading">
          <div>
            <h3>Financial Overview</h3>
            <p>Your business financial position.</p>
          </div>
          <span className="period">All time</span>
        </div>

        <div className="stats">
          <div className="stat-card">
            <div className="stat-top">
              <span>Total balance</span>
              <Wallet size={19} />
            </div>
            <h1>{money(cashBalance)}</h1>
            <small>Cash across every account</small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Total income</span>
              <ArrowDownRight size={19} />
            </div>
            <h1>{money(totalIncome)}</h1>
            <small>Paid income only</small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Total expenses</span>
              <ArrowUpRight size={19} />
            </div>
            <h1>{money(totalExpenses)}</h1>
            <small>Paid expenses only</small>
          </div>
        </div>

        <div className="stats stats-secondary">
          <button
            type="button"
            className="stat-card stat-link"
            onClick={onOpenContacts}
          >
            <div className="stat-top">
              <span>Owed to you</span>
              <ArrowDownRight size={19} />
            </div>
            <h1 className="income-stat">{money(outstanding.owedToYou)}</h1>
            <small>Unpaid sales and other income</small>
          </button>

          <button
            type="button"
            className="stat-card stat-link"
            onClick={onOpenContacts}
          >
            <div className="stat-top">
              <span>You owe</span>
              <ArrowUpRight size={19} />
            </div>
            <h1 className="expense-stat">{money(outstanding.youOwe)}</h1>
            <small>Bills recorded but not paid yet</small>
          </button>
        </div>
      </section>

      <section className="comparison">
        <div className="section-heading">
          <div>
            <h3>This month vs last month</h3>
            <p>
              Paid income, expenses, and profit for {comparison.current.label} against{" "}
              {comparison.previous.label}.
            </p>
          </div>
        </div>

        <div className="comparison-grid">
          {[
            {
              label: "Income",
              current: comparison.current.income,
              previous: comparison.previous.income,
            },
            {
              label: "Expenses",
              current: comparison.current.expenses,
              previous: comparison.previous.expenses,
              invert: true,
            },
            {
              label: "Profit",
              current: comparison.current.profit,
              previous: comparison.previous.profit,
            },
          ].map((item) => {
            const delta = item.current - item.previous;
            return (
              <div className="compare-card" key={item.label}>
                <span>{item.label}</span>
                <strong>{money(item.current)}</strong>
                <small>
                  {comparison.previous.label}: {money(item.previous)}
                </small>
                <em className={`compare-delta ${deltaTone(delta, item.invert)}`}>
                  {formatChange(item.current, item.previous)}
                </em>
              </div>
            );
          })}
        </div>
      </section>

      <section className="analytics">
        <div className="section-heading">
          <div>
            <h3>Financial performance</h3>
            <p>Income versus expenses over the last six months.</p>
          </div>
          <span className="period">Last 6 months</span>
        </div>

        <div className="chart-card">
          <div className="chart-legend">
            <span>
              <i className="legend-income" /> Income
            </span>
            <span>
              <i className="legend-expense" /> Expenses
            </span>
          </div>

          <div className="chart">
            {monthlyData.map((month) => (
              <div className="chart-column" key={month.key}>
                <div className="bar-area">
                  <div className="bar-group">
                    <div
                      className="bar income-bar"
                      style={{
                        height: `${(month.income / maxMonthlyValue) * 100}%`,
                      }}
                      title={`Income: ${money(month.income)}`}
                    />

                    <div
                      className="bar expense-bar"
                      style={{
                        height: `${(month.expenses / maxMonthlyValue) * 100}%`,
                      }}
                      title={`Expenses: ${money(month.expenses)}`}
                    />
                  </div>
                </div>

                <span className="month-label">{month.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="activity" id="transactions">
        <div className="section-heading">
          <div>
            <h3>Recent transactions</h3>
            <p>Keep track of your business activities.</p>
          </div>
          <span className="transaction-count">
            {transactions.length} records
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
                <th></th>
              </tr>
            </thead>

            <tbody>
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((item) => (
                  <tr key={item.id}>
                    <td className="transaction-name">
                      <strong>{item.description}</strong>
                      <span className="entry-meta">
                        {[
                          item.status === "unpaid" ? "Unpaid" : "",
                          contactNames.get(item.contactId),
                          item.paymentMethod
                            ? paymentMethodLabel(item.paymentMethod)
                            : "",
                          item.reference,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </td>

                    <td>{item.date}</td>
                    <td>{item.category}</td>

                    <td
                      className={
                        item.type === "income"
                          ? "income-amount"
                          : item.type === "expense"
                          ? "expense-amount"
                          : "transfer-amount"
                      }
                    >
                      {item.type === "income"
                        ? "+"
                        : item.type === "expense"
                        ? "-"
                        : ""}
                      {money(item.amount)}
                    </td>

                    <td>
                      <span className={`type-badge ${item.type}`}>
                        {item.type}
                      </span>
                    </td>

                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="edit-button"
                          onClick={() => onEditTransaction(item)}
                          aria-label={`Edit ${item.description}`}
                          title="Edit transaction"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          className="delete-button"
                          onClick={() => setPendingDelete(item)}
                          aria-label={`Delete ${item.description}`}
                          title="Delete transaction"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="empty">
                    <div className="empty-icon">
                      <ArrowLeftRight size={23} />
                    </div>

                    <strong>
                      {search ? "No matching transactions" : "No transactions yet"}
                    </strong>

                    <span>
                      {search
                        ? "Try a different search."
                        : "Add your first transaction to get started."}
                    </span>

                    {!search && (
                      <button
                        type="button"
                        className="empty-add-button"
                        onClick={onAddTransaction}
                      >
                        <Plus size={16} />
                        Add transaction
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete transaction?"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.description}" (${money(pendingDelete.amount)} on ${pendingDelete.date})? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete transaction"
        busy={deleting}
        onConfirm={confirmDeleteTransaction}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
