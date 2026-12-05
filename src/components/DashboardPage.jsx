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

import { computeMonthlySeries, computeTotals } from "../utils/ledger";

export default function DashboardPage({
  transactions,
  money,
  notifications,
  hasUnreadNotifications,
  showNotifications,
  onToggleNotifications,
  onCloseNotifications,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
}) {
  const [search, setSearch] = useState("");

  const { totalIncome, totalExpenses, balance } = computeTotals(transactions);
  const monthlyData = computeMonthlySeries(transactions);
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
            <h1>{money(balance)}</h1>
            <small>Income minus expenses</small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Total income</span>
              <ArrowDownRight size={19} />
            </div>
            <h1>{money(totalIncome)}</h1>
            <small>Total money received</small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Total expenses</span>
              <ArrowUpRight size={19} />
            </div>
            <h1>{money(totalExpenses)}</h1>
            <small>Total money spent</small>
          </div>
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
                          onClick={() => onDeleteTransaction(item.id)}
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
    </main>
  );
}
