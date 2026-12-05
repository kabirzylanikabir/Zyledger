import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  X,
} from "lucide-react";

const INCOME_CATEGORIES = ["Sales", "Services", "Other income"];
const EXPENSE_CATEGORIES = [
  "Supplies",
  "Rent",
  "Transport",
  "Salaries",
  "Utilities",
  "Marketing",
  "Other expense",
];

export default function TransactionModal({
  isOpen,
  editingId,
  type,
  description,
  amount,
  category,
  accountId,
  toAccountId,
  date,
  currency,
  accounts,
  modalError,
  onClose,
  onSubmit,
  onChangeType,
  onChangeDescription,
  onChangeAmount,
  onChangeCategory,
  onChangeAccountId,
  onChangeToAccountId,
  onChangeDate,
}) {
  if (!isOpen) return null;

  const categories =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="transaction-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <h3>
              {editingId
                ? "Edit transaction"
                : type === "transfer"
                ? "Transfer funds"
                : "Add transaction"}
            </h3>
            <p>
              {editingId
                ? "Update the details for this entry."
                : type === "transfer"
                ? "Move funds between your business accounts."
                : "Record a business financial activity."}
            </p>
          </div>

          <button
            type="button"
            className="close-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit}>
          <label>Transaction type</label>

          <div
            className={`type-selector ${
              accounts.length >= 2 ? "three-cols" : ""
            }`}
          >
            <button
              type="button"
              className={type === "income" ? "selected income" : ""}
              onClick={() => onChangeType("income")}
            >
              <ArrowDownRight size={18} />
              Income
            </button>

            <button
              type="button"
              className={type === "expense" ? "selected expense" : ""}
              onClick={() => onChangeType("expense")}
            >
              <ArrowUpRight size={18} />
              Expense
            </button>

            {accounts.length >= 2 && (
              <button
                type="button"
                className={type === "transfer" ? "selected transfer" : ""}
                onClick={() => onChangeType("transfer")}
              >
                <ArrowLeftRight size={17} />
                Transfer
              </button>
            )}
          </div>

          <label htmlFor="description">Description</label>
          <input
            id="description"
            type="text"
            placeholder={
              type === "transfer"
                ? "e.g. Cash deposit to bank"
                : "e.g. Customer payment"
            }
            value={description}
            onChange={(e) => onChangeDescription(e.target.value)}
            required
          />

          <label htmlFor="amount">Amount ({currency})</label>
          <input
            id="amount"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Enter amount"
            value={amount}
            onChange={(e) => onChangeAmount(e.target.value)}
            required
          />

          <label htmlFor="account">
            {type === "transfer" ? "From account" : "Account"}
          </label>
          <select
            id="account"
            value={accountId}
            onChange={(e) => onChangeAccountId(e.target.value)}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.type})
              </option>
            ))}
          </select>

          {type === "transfer" ? (
            <>
              <label htmlFor="to-account">To account</label>
              <select
                id="to-account"
                value={toAccountId}
                onChange={(e) => onChangeToAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <label htmlFor="category">Category</label>
              <select
                id="category"
                value={category}
                onChange={(e) => onChangeCategory(e.target.value)}
              >
                {categories.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </>
          )}

          <label htmlFor="date">
            <CalendarDays size={15} /> Transaction date
          </label>
          <input
            id="date"
            type="date"
            value={date}
            onChange={(e) => onChangeDate(e.target.value)}
            required
          />

          {modalError && <p className="modal-error">{modalError}</p>}

          <button type="submit" className="submit-button">
            {editingId
              ? "Update transaction"
              : type === "transfer"
              ? "Save transfer"
              : "Save transaction"}
          </button>
        </form>
      </div>
    </div>
  );
}
