import { useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";

import ConfirmDialog from "./ConfirmDialog";
import { computeAccountStats } from "../utils/ledger";

const ACCOUNT_TYPE_ICONS = {
  Bank: Landmark,
  Cash: Wallet,
  "Mobile Money": Smartphone,
  Other: Building2,
};

export default function AccountsPage({
  accounts,
  transactions,
  money,
  onSaveAccount,
  onDeleteAccount,
  onAddTransactionForAccount,
  onTransferFunds,
}) {
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState("Bank");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const accountStats = computeAccountStats(accounts, transactions);

  const combinedBalance = accountStats.reduce(
    (sum, acc) => sum + acc.currentBalance,
    0
  );

  function openCreateModal() {
    setEditingId(null);
    setName("");
    setAccountType("Bank");
    setOpeningBalance("0");
    setModalError("");
    setShowAccountModal(true);
  }

  function openEditModal(account) {
    setEditingId(account.id);
    setName(account.name);
    setAccountType(account.type || "Bank");
    setOpeningBalance(String(account.openingBalance ?? 0));
    setModalError("");
    setShowAccountModal(true);
  }

  async function handleSubmitAccount(e) {
    e.preventDefault();
    const cleanName = name.trim();
    const parsedBalance = Number(openingBalance || 0);
    if (!cleanName) {
      setModalError("Please enter an account name.");
      return;
    }
    if (!Number.isFinite(parsedBalance)) {
      setModalError("Opening balance must be a valid number.");
      return;
    }

    setModalError("");
    setSaving(true);
    try {
      await onSaveAccount(
        {
          id: editingId || crypto.randomUUID(),
          name: cleanName,
          type: accountType,
          openingBalance: parsedBalance,
        },
        !editingId
      );
      setName("");
      setAccountType("Bank");
      setOpeningBalance("0");
      setEditingId(null);
      setShowAccountModal(false);
    } catch (error) {
      setModalError(error.message || "Could not save this account.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteAccount() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteAccount(pendingDelete.id);
    } catch {
      // Error is surfaced by the workspace error banner.
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  const fallbackAccountName =
    accounts.find((acc) => acc.id !== pendingDelete?.id)?.name ||
    "Main Business Account";

  return (
    <main className="main" id="accounts-page">
      <header className="page-header">
        <div>
          <p className="welcome">Cash &amp; Balances</p>
          <h2>Business Accounts</h2>
          <p className="page-subtitle">
            Track balances and transfer funds across your bank, cash, and mobile wallets.
          </p>
        </div>

        <div className="report-controls">
          <button
            type="button"
            className="secondary-button"
            onClick={onTransferFunds}
            disabled={accounts.length < 2}
            title={
              accounts.length < 2
                ? "Add a second account to transfer funds between wallets"
                : "Transfer funds between accounts"
            }
          >
            <ArrowLeftRight size={16} />
            Transfer funds
          </button>

          <button
            type="button"
            className="add-button"
            onClick={openCreateModal}
          >
            <Plus size={18} />
            Add account
          </button>
        </div>
      </header>

      <section className="overview report-summary">
        <div className="stats">
          <div className="stat-card">
            <div className="stat-top">
              <span>Combined Balance</span>
              <Wallet size={19} />
            </div>
            <h1>{money(combinedBalance)}</h1>
            <small>
              Across {accounts.length}{" "}
              {accounts.length === 1 ? "account" : "accounts"}
            </small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Total Opening Balances</span>
              <Landmark size={19} />
            </div>
            <h1>
              {money(
                accounts.reduce(
                  (sum, acc) => sum + Number(acc.openingBalance || 0),
                  0
                )
              )}
            </h1>
            <small>Starting funds across wallets</small>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Recorded Transactions</span>
              <Building2 size={19} />
            </div>
            <h1>{transactions.length}</h1>
            <small>Linked to active accounts</small>
          </div>
        </div>
      </section>

      <section className="accounts-grid">
        {accountStats.map((account) => {
          const Icon = ACCOUNT_TYPE_ICONS[account.type] || Wallet;
          const canDelete = accounts.length > 1 && account.id !== "main";

          return (
            <article key={account.id} className="account-card">
              <div className="account-card-top">
                <div className="account-identity">
                  <div className="account-icon">
                    <Icon size={19} />
                  </div>
                  <div>
                    <h3>{account.name}</h3>
                    <span className="account-type-pill">{account.type}</span>
                  </div>
                </div>

                <div className="row-actions">
                  <button
                    type="button"
                    className="edit-button"
                    onClick={() => openEditModal(account)}
                    aria-label={`Edit ${account.name}`}
                    title="Edit account"
                  >
                    <Pencil size={15} />
                  </button>

                  {canDelete && (
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => setPendingDelete(account)}
                      aria-label={`Delete ${account.name}`}
                      title="Delete account"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>

              <div className="account-balance">
                <span>Current balance</span>
                <strong
                  className={
                    account.currentBalance >= 0 ? "income-stat" : "expense-stat"
                  }
                >
                  {money(account.currentBalance)}
                </strong>
              </div>

              <div className="account-metrics">
                <div>
                  <small>Inflow</small>
                  <span className="income-amount">{money(account.inflow)}</span>
                </div>
                <div>
                  <small>Outflow</small>
                  <span className="expense-amount">{money(account.outflow)}</span>
                </div>
                <div>
                  <small>Entries</small>
                  <span>{account.transactionCount}</span>
                </div>
              </div>

              <button
                type="button"
                className="secondary-button account-action-btn"
                onClick={() => onAddTransactionForAccount(account.id)}
              >
                <Plus size={15} />
                Record transaction
              </button>
            </article>
          );
        })}
      </section>

      {showAccountModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!saving) setShowAccountModal(false);
          }}
        >
          <div
            className="transaction-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>{editingId ? "Edit account" : "Add account"}</h3>
                <p>
                  {editingId
                    ? "Update the account name, type, or opening balance."
                    : "Create a wallet or bank account to track balances."}
                </p>
              </div>
              <button
                type="button"
                className="close-button"
                onClick={() => setShowAccountModal(false)}
                disabled={saving}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitAccount}>
              <label htmlFor="account-name">Account name</label>
              <input
                id="account-name"
                type="text"
                placeholder="e.g. Zenith Business Bank"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                required
              />

              <label htmlFor="account-type">Account type</label>
              <select
                id="account-type"
                value={accountType}
                onChange={(e) => setAccountType(e.target.value)}
              >
                <option value="Bank">Bank</option>
                <option value="Cash">Cash</option>
                <option value="Mobile Money">Mobile Money</option>
                <option value="Other">Other</option>
              </select>

              <label htmlFor="opening-balance">Opening balance</label>
              <input
                id="opening-balance"
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />

              {modalError && <p className="modal-error">{modalError}</p>}

              <button type="submit" className="submit-button" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update account"
                  : "Save account"}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete account?"
        message={
          pendingDelete
            ? pendingDelete.transactionCount > 0
              ? `"${pendingDelete.name}" has ${pendingDelete.transactionCount} linked transaction(s) that will be moved to ${fallbackAccountName}.`
              : `Delete "${pendingDelete.name}"? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete account"
        busy={deleting}
        onConfirm={confirmDeleteAccount}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
