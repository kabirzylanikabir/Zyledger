import { useState } from "react";
import { Check, Download, LogOut, Trash2, Upload } from "lucide-react";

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
  onImportBackup,
  onClearTransactions,
}) {
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [accountLabel, setAccountLabel] = useState(settings.accountLabel);
  const [currency, setCurrency] = useState(settings.currency);
  const [lowBalanceAlert, setLowBalanceAlert] = useState(
    settings.lowBalanceAlert
  );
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

        onImportBackup({
          transactions: validTransactions,
          accounts: validAccounts,
          settings: importedSettings,
        });

        if (importedSettings) {
          setBusinessName(importedSettings.businessName || businessName);
          setAccountLabel(importedSettings.accountLabel || accountLabel);
          setCurrency(importedSettings.currency || currency);
          if (typeof importedSettings.lowBalanceAlert === "boolean") {
            setLowBalanceAlert(importedSettings.lowBalanceAlert);
          }
        }

        setImportMessage(
          `Imported ${validTransactions.length} transactions${
            validAccounts ? ` and ${validAccounts.length} accounts` : ""
          }.`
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
            <span>Show negative balance alerts in notifications</span>
          </label>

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
            backup (transactions, accounts, and settings) to keep a copy or
            restore on another device.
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
      </section>
    </main>
  );
}
