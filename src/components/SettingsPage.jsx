import { useState } from "react";
import { Check, Download, LogOut, Plus, Trash2, Upload, X } from "lucide-react";

import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  normalizeCategoryList,
} from "../utils/categories";

const CURRENCIES = [
  { code: "NGN", label: "Nigerian Naira (NGN)" },
  { code: "USD", label: "US Dollar (USD)" },
  { code: "GBP", label: "British Pound (GBP)" },
  { code: "EUR", label: "Euro (EUR)" },
];

export default function SettingsPage({
  user,
  settings,
  onSaveSettings,
  onLogout,
  transactions,
  accounts,
  contacts,
  onImportBackup,
  onClearTransactions,
}) {
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [accountLabel, setAccountLabel] = useState(settings.accountLabel);
  const [currency, setCurrency] = useState(settings.currency);
  const [lowBalanceAlert, setLowBalanceAlert] = useState(
    settings.lowBalanceAlert
  );
  const [lowBalanceThreshold, setLowBalanceThreshold] = useState(
    String(settings.lowBalanceThreshold ?? 0)
  );
  const [incomeCategories, setIncomeCategories] = useState(
    settings.incomeCategories || DEFAULT_INCOME_CATEGORIES
  );
  const [expenseCategories, setExpenseCategories] = useState(
    settings.expenseCategories || DEFAULT_EXPENSE_CATEGORIES
  );
  const [newIncomeCategory, setNewIncomeCategory] = useState("");
  const [newExpenseCategory, setNewExpenseCategory] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importMessage, setImportMessage] = useState("");

  function handleSave(e) {
    e.preventDefault();
    onSaveSettings({
      businessName: businessName.trim() || "My Business",
      accountLabel: accountLabel.trim() || "Business account",
      currency,
      lowBalanceAlert,
      lowBalanceThreshold: Number(lowBalanceThreshold) || 0,
      incomeCategories: normalizeCategoryList(
        incomeCategories,
        DEFAULT_INCOME_CATEGORIES
      ),
      expenseCategories: normalizeCategoryList(
        expenseCategories,
        DEFAULT_EXPENSE_CATEGORIES
      ),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  function handleExportBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      transactions,
      accounts,
      settings,
      contacts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zyledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed.transactions;
        if (!Array.isArray(list)) {
          setImportMessage("Invalid backup format.");
          return;
        }
        const validTransactions = list.filter(
          (item) =>
            item &&
            typeof item.description === "string" &&
            Number(item.amount) > 0 &&
            (item.type === "income" ||
              item.type === "expense" ||
              item.type === "transfer") &&
            typeof item.date === "string"
        );

        const validAccounts = Array.isArray(parsed.accounts)
          ? parsed.accounts.filter(
              (acc) => acc && typeof acc.id === "string" && typeof acc.name === "string"
            )
          : null;

        const importedSettings =
          parsed.settings && typeof parsed.settings === "object"
            ? parsed.settings
            : null;

        const validContacts = Array.isArray(parsed.contacts)
          ? parsed.contacts.filter(
              (item) =>
                item && typeof item.id === "string" && typeof item.name === "string"
            )
          : null;

        onImportBackup({
          transactions: validTransactions,
          accounts: validAccounts,
          contacts: validContacts,
          settings: importedSettings,
        });

        if (importedSettings) {
          setBusinessName(importedSettings.businessName || businessName);
          setAccountLabel(importedSettings.accountLabel || accountLabel);
          setCurrency(importedSettings.currency || currency);
          if (typeof importedSettings.lowBalanceAlert === "boolean") {
            setLowBalanceAlert(importedSettings.lowBalanceAlert);
          }
          if (importedSettings.lowBalanceThreshold !== undefined) {
            setLowBalanceThreshold(String(Number(importedSettings.lowBalanceThreshold) || 0));
          }
          if (Array.isArray(importedSettings.incomeCategories)) {
            setIncomeCategories(
              normalizeCategoryList(
                importedSettings.incomeCategories,
                DEFAULT_INCOME_CATEGORIES
              )
            );
          }
          if (Array.isArray(importedSettings.expenseCategories)) {
            setExpenseCategories(
              normalizeCategoryList(
                importedSettings.expenseCategories,
                DEFAULT_EXPENSE_CATEGORIES
              )
            );
          }
        }

        const contactCount = validContacts ? validContacts.length : 0;
        setImportMessage(
          `Imported ${validTransactions.length} transactions${
            validAccounts ? `, ${validAccounts.length} accounts` : ""
          }${contactCount ? `, and ${contactCount} contacts` : ""}.`
        );
      } catch {
        setImportMessage("Could not parse JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <main className="main" id="settings-page">
      <header className="page-header">
        <div>
          <p className="welcome">Workspace Preferences</p>
          <h2>Settings</h2>
          <p className="page-subtitle">
            Customize your business profile, currency, and data backups.
          </p>
        </div>
      </header>

      <section className="settings-grid">
        <form className="settings-card" onSubmit={handleSave}>
          <div className="settings-card-header">
            <h3>Business Profile &amp; Preferences</h3>
            {savedNotice && (
              <span className="saved-pill">
                <Check size={14} /> Saved
              </span>
            )}
          </div>

          <label htmlFor="business-name">Business name</label>
          <input
            id="business-name"
            type="text"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="My Business"
            required
          />

          <label htmlFor="account-label">Account subtitle</label>
          <input
            id="account-label"
            type="text"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
            placeholder="Business account"
          />

          <label htmlFor="currency-select">Display currency</label>
          <select
            id="currency-select"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {CURRENCIES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={lowBalanceAlert}
              onChange={(e) => setLowBalanceAlert(e.target.checked)}
            />
            <span>Alert when an account falls below this amount</span>
          </label>

          <label htmlFor="low-balance-threshold">Low-balance amount</label>
          <input
            id="low-balance-threshold"
            type="number"
            min="0"
            step="0.01"
            value={lowBalanceThreshold}
            onChange={(e) => setLowBalanceThreshold(e.target.value)}
            disabled={!lowBalanceAlert}
          />

          <button type="submit" className="submit-button">
            Save preferences
          </button>
        </form>

        <div className="settings-card">
          <div className="settings-card-header">
            <h3>Data &amp; Backup</h3>
          </div>
          <p className="settings-description">
            Your records are stored locally in this browser. Export a full JSON
            backup (transactions, accounts, contacts, and settings) to keep a
            copy or restore on another device.
          </p>

          <div className="settings-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={handleExportBackup}
            >
              <Download size={16} />
              Export full backup ({transactions.length} entries)
            </button>

            <label className="secondary-button file-upload-button">
              <Upload size={16} />
              Import JSON backup
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                hidden
              />
            </label>
          </div>

          {importMessage && (
            <p className="import-feedback">{importMessage}</p>
          )}

          {user && (
            <div className="account-session-box">
              <div>
                <strong>{user.fullName}</strong>
                <span>Signed in as {user.email}</span>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={onLogout}
              >
                <LogOut size={15} />
                Log out
              </button>
            </div>
          )}

          <div className="danger-zone">
            <div>
              <strong>Clear all transactions</strong>
              <p>Permanently remove all {transactions.length} saved entries.</p>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                className="danger-button"
                disabled={transactions.length === 0}
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={15} />
                Clear data
              </button>
            ) : (
              <div className="confirm-clear-actions">
                <button
                  type="button"
                  className="danger-button solid"
                  onClick={() => {
                    onClearTransactions();
                    setConfirmClear(false);
                  }}
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-card-header">
            <h3>Categories</h3>
          </div>
          <p className="settings-description">
            Add the income and expense categories this business actually uses.
            Save preferences to apply them to new transactions.
          </p>

          <CategoryEditor
            label="Income categories"
            inputId="new-income-category"
            categories={incomeCategories}
            draft={newIncomeCategory}
            onDraftChange={setNewIncomeCategory}
            onChange={setIncomeCategories}
          />

          <CategoryEditor
            label="Expense categories"
            inputId="new-expense-category"
            categories={expenseCategories}
            draft={newExpenseCategory}
            onDraftChange={setNewExpenseCategory}
            onChange={setExpenseCategories}
          />

          <button type="button" className="submit-button" onClick={handleSave}>
            Save preferences
          </button>
        </div>
      </section>
    </main>
  );
}

function CategoryEditor({
  label,
  inputId,
  categories,
  draft,
  onDraftChange,
  onChange,
}) {
  function addCategory() {
    const name = draft.trim();
    if (!name) return;
    if (categories.some((item) => item.toLowerCase() === name.toLowerCase())) {
      onDraftChange("");
      return;
    }
    onChange([...categories, name]);
    onDraftChange("");
  }

  return (
    <div className="category-editor">
      <label htmlFor={inputId}>{label}</label>
      <div className="category-add-row">
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCategory();
            }
          }}
          placeholder="Add a category"
        />
        <button type="button" className="secondary-button" onClick={addCategory}>
          <Plus size={15} />
          Add
        </button>
      </div>
      <ul className="category-chip-list">
        {categories.map((category) => (
          <li key={category}>
            <span>{category}</span>
            <button
              type="button"
              aria-label={`Remove ${category}`}
              disabled={categories.length === 1}
              onClick={() =>
                onChange(categories.filter((item) => item !== category))
              }
            >
              <X size={13} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
