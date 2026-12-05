import { useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  Landmark,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";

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
  onAddAccount,
  onDeleteAccount,
  onAddTransactionForAccount,
  onTransferFunds,
}) {
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState("Bank");
  const [openingBalance, setOpeningBalance] = useState("0");

  const accountStats = computeAccountStats(accounts, transactions);

  const combinedBalance = accountStats.reduce(
    (sum, acc) => sum + acc.currentBalance,
    0
  );

  function handleCreateAccount(e) {
    e.preventDefault();
    if (!name.trim()) return;

    onAddAccount({
      id: crypto.randomUUID(),
      name: name.trim(),
      type: accountType,
      openingBalance: Number(openingBalance) || 0,
    });

    setName("");
    setAccountType("Bank");
    setOpeningBalance("0");
    setShowAccountModal(false);
  }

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
            onClick={() => setShowAccountModal(true)}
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

                {canDelete && (
                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => onDeleteAccount(account.id)}
                    aria-label={`Delete ${account.name}`}
                    title="Delete account"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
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
          onClick={() => setShowAccountModal(false)}
        >
          <div
            className="transaction-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>Add account</h3>
                <p>Create a wallet or bank account to track balances.</p>
              </div>
              <button
                type="button"
                className="close-button"
                onClick={() => setShowAccountModal(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateAccount}>
              <label htmlFor="account-name">Account name</label>
              <input
                id="account-name"
                type="text"
                placeholder="e.g. Zenith Business Bank"
                value={name}
                onChange={(e) => setName(e.target.value)}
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

              <button type="submit" className="submit-button">
                Save account
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
