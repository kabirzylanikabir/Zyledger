import { useState } from "react";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import ConfirmDialog from "./ConfirmDialog";
import { paymentMethodLabel } from "../utils/categories";
import { downloadCsv } from "../utils/csv";

const PAGE_SIZE = 10;

const SORT_OPTIONS = {
  "date-desc": (a, b) => b.date.localeCompare(a.date),
  "date-asc": (a, b) => a.date.localeCompare(b.date),
  "amount-desc": (a, b) => Number(b.amount) - Number(a.amount),
  "amount-asc": (a, b) => Number(a.amount) - Number(b.amount),
};

export default function TransactionsPage({
  transactions,
  accounts,
  contacts,
  money,
  today,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onToggleStatus,
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("date-desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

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

  async function handleToggle(id) {
    setTogglingId(id);
    try {
      await onToggleStatus(id);
    } finally {
      setTogglingId(null);
    }
  }

  const accountNames = new Map(accounts.map((acc) => [acc.id, acc.name]));
  const contactNames = new Map(contacts.map((contact) => [contact.id, contact.name]));
  const defaultAccountId = accounts[0]?.id || "main";
  const defaultAccountName = accounts[0]?.name || "Main Business Account";

  const categories = [...new Set(transactions.map((item) => item.category))].sort();

  const filteredTransactions = [...transactions]
    .filter((item) => {
      const accountId = item.accountId || defaultAccountId;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (statusFilter === "unpaid" && item.status !== "unpaid") return false;
      if (
        statusFilter === "paid" &&
        (item.type === "transfer" || item.status === "unpaid")
      ) {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (
        accountFilter !== "all" &&
        accountId !== accountFilter &&
        item.toAccountId !== accountFilter
      ) {
        return false;
      }
      if (dateFrom && item.date < dateFrom) return false;
      if (dateTo && item.date > dateTo) return false;
      if (
        search.trim() &&
        !`${item.description} ${item.category} ${item.reference || ""} ${
          contactNames.get(item.contactId) || ""
        } ${item.paymentMethod ? paymentMethodLabel(item.paymentMethod) : ""}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    })
    .sort(SORT_OPTIONS[sortBy] || SORT_OPTIONS["date-desc"]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const paginatedTransactions = filteredTransactions.slice(
    pageStart,
    pageStart + PAGE_SIZE
  );

  const filteredIncome = filteredTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const filteredExpenses = filteredTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    typeFilter !== "all" ||
    statusFilter !== "all" ||
    categoryFilter !== "all" ||
    accountFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  function formatAccountLabel(item) {
    const fromName = accountNames.get(item.accountId) || defaultAccountName;
    if (item.type === "transfer") {
      const toName = accountNames.get(item.toAccountId) || defaultAccountName;
      return `${fromName} → ${toName}`;
    }
    return fromName;
  }

  function clearFilters() {
    setSearch("");
    setTypeFilter("all");
    setStatusFilter("all");
    setCategoryFilter("all");
    setAccountFilter("all");
    setDateFrom("");
    setDateTo("");
    setCurrentPage(1);
  }

  function exportFilteredCsv() {
    const rows = [
      [
        "Date",
        "Description",
        "Category",
        "Account",
        "Contact",
        "Status",
        "Payment method",
        "Reference",
        "Type",
        "Amount",
      ],
      ...filteredTransactions.map((item) => [
        item.date,
        item.description,
        item.category,
        formatAccountLabel(item),
        contactNames.get(item.contactId) || "",
        item.type === "transfer" ? "Paid" : item.status === "unpaid" ? "Unpaid" : "Paid",
        item.type === "transfer" ? "" : paymentMethodLabel(item.paymentMethod),
        item.reference || "",
        item.type,
        item.amount,
      ]),
    ];
    downloadCsv(`zyledger-transactions-${today}.csv`, rows);
  }

  return (
    <main className="main" id="transactions-page">
      <header className="page-header">
        <div>
          <p className="welcome">Bookkeeping Ledger</p>
          <h2>All Transactions</h2>
          <p className="page-subtitle">
            Search, filter, edit, and export every recorded entry.
          </p>
        </div>

        <div className="report-controls">
          <button
            type="button"
            className="secondary-button"
            onClick={exportFilteredCsv}
            disabled={filteredTransactions.length === 0}
          >
            <Download size={16} />
            Export CSV
          </button>

          <button type="button" className="add-button" onClick={onAddTransaction}>
            <Plus size={18} />
            Add transaction
          </button>
        </div>
      </header>

      <section className="filter-bar">
        <div className="search-box filter-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search description, contact, or reference..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <select
          className="filter-select"
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
          <option value="transfer">Transfer</option>
        </select>

        <select
          className="filter-select"
          aria-label="Filter by payment status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">Paid and unpaid</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
        </select>

        <select
          className="filter-select"
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter by account"
          value={accountFilter}
          onChange={(e) => {
            setAccountFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All accounts</option>
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.name}
            </option>
          ))}
        </select>

        <div className="date-range-inputs">
          <input
            type="date"
            aria-label="Filter from date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setCurrentPage(1);
            }}
          />
          <span>to</span>
          <input
            type="date"
            aria-label="Filter to date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <select
          className="filter-select"
          aria-label="Sort transactions"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="date-desc">Newest first</option>
          <option value="date-asc">Oldest first</option>
          <option value="amount-desc">Highest amount</option>
          <option value="amount-asc">Lowest amount</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="secondary-button"
            onClick={clearFilters}
          >
            Reset
          </button>
        )}
      </section>

      <section className="transactions-summary-strip">
        <span>
          Showing{" "}
          <strong>
            {filteredTransactions.length === 0 ? 0 : pageStart + 1}–
            {Math.min(pageStart + PAGE_SIZE, filteredTransactions.length)}
          </strong>{" "}
          of {filteredTransactions.length} filtered ({transactions.length} total)
        </span>
        <div className="transactions-summary-totals">
          <span className="income-amount">In: {money(filteredIncome)}</span>
          <span className="expense-amount">Out: {money(filteredExpenses)}</span>
          <span>Net: {money(filteredIncome - filteredExpenses)}</span>
        </div>
      </section>

      <section className="table-container">
        <table>
          <thead>
            <tr>
              <th>TRANSACTION</th>
              <th>DATE</th>
              <th>CATEGORY</th>
              <th>ACCOUNT</th>
              <th>AMOUNT</th>
              <th>TYPE</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {paginatedTransactions.length > 0 ? (
              paginatedTransactions.map((item) => (
                <tr key={item.id}>
                  <td className="transaction-name">
                    <strong>{item.description}</strong>
                    <span className="entry-meta">
                      {[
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
                  <td>{formatAccountLabel(item)}</td>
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
                    {item.type !== "transfer" && (
                      <span
                        className={`type-badge ${
                          item.status === "unpaid" ? "unpaid" : "paid"
                        }`}
                      >
                        {item.status === "unpaid" ? "unpaid" : "paid"}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      {item.type !== "transfer" && (
                        <button
                          type="button"
                          className="edit-button"
                          disabled={togglingId === item.id}
                          onClick={() => handleToggle(item.id)}
                          aria-label={
                            item.status === "unpaid"
                              ? `Mark ${item.description} paid`
                              : `Mark ${item.description} unpaid`
                          }
                          title={
                            item.status === "unpaid" ? "Mark paid" : "Mark unpaid"
                          }
                        >
                          {item.status === "unpaid" ? "Pay" : "Unpaid"}
                        </button>
                      )}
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
                <td colSpan="7" className="empty">
                  <div className="empty-icon">
                    <ArrowLeftRight size={23} />
                  </div>
                  <strong>
                    {hasActiveFilters
                      ? "No matching transactions"
                      : "No transactions yet"}
                  </strong>
                  <span>
                    {hasActiveFilters
                      ? "Try adjusting or clearing your filters."
                      : "Add your first transaction to get started."}
                  </span>
                  {!hasActiveFilters && (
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
      </section>

      {totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            className="secondary-button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <span className="pagination-info">
            Page {safePage} of {totalPages}
          </span>

          <button
            type="button"
            className="secondary-button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      )}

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
