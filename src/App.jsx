import { useEffect, useState } from "react";

import AuthPage from "./components/AuthPage";
import Sidebar from "./components/Sidebar";
import DashboardPage from "./components/DashboardPage";
import TransactionsPage from "./components/TransactionsPage";
import ReportsPage from "./components/ReportsPage";
import AccountsPage from "./components/AccountsPage";
import SettingsPage from "./components/SettingsPage";
import TransactionModal from "./components/TransactionModal";
import {
  getCurrentSession,
  getUserStorageKeys,
  logout,
  updateSessionBusinessName,
} from "./utils/auth";
import { formatMoney, getLocalToday } from "./utils/formatters";
import { computeTotals } from "./utils/ledger";
import "./App.css";

const DEFAULT_ACCOUNTS = [
  { id: "main", name: "Main Business Account", type: "Bank", openingBalance: 0 },
];

const DEFAULT_SETTINGS = {
  businessName: "My Business",
  accountLabel: "Business account",
  currency: "NGN",
  lowBalanceAlert: true,
};

const today = getLocalToday();

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function ZyledgerWorkspace({ user, onLogout, onUpdateUser }) {
  const storageKeys = getUserStorageKeys(user.id);
  const [activePage, setActivePage] = useState("Dashboard");
  const [transactions, setTransactions] = useState(() =>
    readStorage(storageKeys.transactions, [])
  );
  const [accounts, setAccounts] = useState(() => {
    const saved = readStorage(storageKeys.accounts, DEFAULT_ACCOUNTS);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_ACCOUNTS;
  });
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    businessName: user.businessName || DEFAULT_SETTINGS.businessName,
    ...readStorage(storageKeys.settings, {}),
  }));

  const [showModal, setShowModal] = useState(false);
  const [type, setType] = useState("income");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Sales");
  const [accountId, setAccountId] = useState(() => accounts[0]?.id || "main");
  const [toAccountId, setToAccountId] = useState(() => accounts[1]?.id || "");
  const [editingId, setEditingId] = useState(null);
  const [modalError, setModalError] = useState("");
  const [date, setDate] = useState(today);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const money = (value) => formatMoney(value, settings.currency);

  useEffect(() => {
    localStorage.setItem(storageKeys.transactions, JSON.stringify(transactions));
  }, [storageKeys.transactions, transactions]);

  useEffect(() => {
    localStorage.setItem(storageKeys.accounts, JSON.stringify(accounts));
  }, [accounts, storageKeys.accounts]);

  useEffect(() => {
    localStorage.setItem(storageKeys.settings, JSON.stringify(settings));
  }, [settings, storageKeys.settings]);

  function handleSaveSettings(nextSettings) {
    setSettings(nextSettings);
    const updatedUser = updateSessionBusinessName(
      user.id,
      nextSettings.businessName
    );
    if (updatedUser) {
      onUpdateUser(updatedUser);
    }
  }

  const { balance } = computeTotals(transactions);

  function navigateTo(page) {
    setActivePage(page);
    setShowNotifications(false);
    setMobileMenuOpen(false);
  }

  function closeModal() {
    setShowModal(false);
    setEditingId(null);
    setModalError("");
    setDescription("");
    setAmount("");
    setType("income");
    setCategory("Sales");
    setDate(today);
  }

  function openModal(preferredAccountId) {
    setEditingId(null);
    setModalError("");
    setType("income");
    setCategory("Sales");
    setDescription("");
    setAmount("");
    setDate(today);
    const initialSource =
      typeof preferredAccountId === "string"
        ? preferredAccountId
        : accounts[0]?.id || "main";
    setAccountId(initialSource);
    setToAccountId(accounts.find((acc) => acc.id !== initialSource)?.id || "");
    setShowModal(true);
  }

  function openTransferModal() {
    if (accounts.length < 2) return;
    setEditingId(null);
    setModalError("");
    setType("transfer");
    setCategory("Transfer");
    setDescription("Account transfer");
    setAmount("");
    setDate(today);
    setAccountId(accounts[0].id);
    setToAccountId(accounts[1].id);
    setShowModal(true);
  }

  function openEditModal(item) {
    setEditingId(item.id);
    setModalError("");
    setType(item.type);
    setDescription(item.description);
    setAmount(String(item.amount));
    setCategory(item.category);
    const source = item.accountId || accounts[0]?.id || "main";
    setAccountId(source);
    setToAccountId(
      item.toAccountId || accounts.find((acc) => acc.id !== source)?.id || ""
    );
    setDate(item.date);
    setShowModal(true);
  }

  function handleChangeModalType(nextType) {
    setType(nextType);
    setModalError("");
    if (nextType === "income") {
      setCategory("Sales");
    } else if (nextType === "expense") {
      setCategory("Supplies");
    } else {
      setCategory("Transfer");
      if (!toAccountId || toAccountId === accountId) {
        const other = accounts.find((acc) => acc.id !== accountId);
        if (other) setToAccountId(other.id);
      }
    }
  }

  function saveTransaction(e) {
    e.preventDefault();
    setModalError("");

    if (!description.trim() || !amount || Number(amount) <= 0) {
      return;
    }

    const sourceAccountId = accountId || accounts[0]?.id || "main";
    if (type === "transfer" && (!toAccountId || sourceAccountId === toAccountId)) {
      setModalError("Please select two different accounts for a transfer.");
      return;
    }

    const entry = {
      id: editingId || crypto.randomUUID(),
      type,
      description: description.trim(),
      amount: Number(amount),
      category: type === "transfer" ? "Transfer" : category,
      accountId: sourceAccountId,
      ...(type === "transfer" ? { toAccountId } : {}),
      date,
    };

    if (editingId) {
      setTransactions((previous) =>
        previous.map((item) => (item.id === editingId ? entry : item))
      );
    } else {
      setTransactions((previous) => [entry, ...previous]);
      setNotificationsRead(false);
    }

    closeModal();
  }

  function deleteTransaction(id) {
    setTransactions((previous) => previous.filter((item) => item.id !== id));
  }

  function addAccount(newAccount) {
    setAccounts((previous) => [...previous, newAccount]);
  }

  function deleteAccount(id) {
    const fallbackId = accounts.find((acc) => acc.id !== id)?.id || "main";
    setAccounts((previous) => previous.filter((acc) => acc.id !== id));
    setTransactions((previous) =>
      previous.map((item) => ({
        ...item,
        accountId: item.accountId === id ? fallbackId : item.accountId,
        toAccountId: item.toAccountId === id ? fallbackId : item.toAccountId,
      }))
    );
  }

  function importBackup({
    transactions: importedTransactions,
    accounts: importedAccounts,
    settings: importedSettings,
  }) {
    if (importedAccounts && importedAccounts.length > 0) {
      setAccounts((previous) => {
        const existingIds = new Set(previous.map((acc) => acc.id));
        const newAccounts = importedAccounts.filter(
          (acc) => !existingIds.has(acc.id)
        );
        return [...previous, ...newAccounts];
      });
    }

    if (importedSettings) {
      setSettings((previous) => ({ ...previous, ...importedSettings }));
    }

    const defaultAccId =
      importedAccounts?.[0]?.id || accounts[0]?.id || "main";
    setTransactions((previous) => {
      const existingIds = new Set(previous.map((item) => item.id));
      const normalized = importedTransactions
        .map((item) => ({
          id: item.id || crypto.randomUUID(),
          type: item.type,
          description: item.description.trim(),
          amount: Number(item.amount),
          category:
            item.category || (item.type === "transfer" ? "Transfer" : "Other"),
          accountId: item.accountId || defaultAccId,
          ...(item.type === "transfer" && item.toAccountId
            ? { toAccountId: item.toAccountId }
            : {}),
          date: item.date,
        }))
        .filter((item) => !existingIds.has(item.id));
      return [...normalized, ...previous];
    });
    setNotificationsRead(false);
  }

  const notifications = [];
  if (settings.lowBalanceAlert && balance < 0) {
    notifications.push({
      id: "negative-balance",
      title: "Negative balance alert",
      detail: `Expenses exceed income by ${money(Math.abs(balance))}.`,
      tone: "warning",
    });
  }
  if (transactions.length > 0) {
    const latest = transactions[0];
    const sign =
      latest.type === "income" ? "+" : latest.type === "expense" ? "-" : "";
    notifications.push({
      id: `latest-${latest.id}`,
      title: `Latest ${latest.type}: ${latest.description}`,
      detail: `${sign}${money(latest.amount)} on ${latest.date}`,
      tone: latest.type,
    });
  }

  const hasUnreadNotifications = notifications.length > 0 && !notificationsRead;

  return (
    <div className="app">
      <Sidebar
        activePage={activePage}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        onNavigate={navigateTo}
        onLogout={onLogout}
        businessName={settings.businessName}
        accountLabel={settings.accountLabel}
      />

      {activePage === "Dashboard" && (
        <DashboardPage
          transactions={transactions}
          money={money}
          notifications={notifications}
          hasUnreadNotifications={hasUnreadNotifications}
          showNotifications={showNotifications}
          onToggleNotifications={() => {
            setShowNotifications((prev) => !prev);
            setNotificationsRead(true);
          }}
          onCloseNotifications={() => setShowNotifications(false)}
          onAddTransaction={() => openModal()}
          onEditTransaction={openEditModal}
          onDeleteTransaction={deleteTransaction}
        />
      )}

      {activePage === "Transactions" && (
        <TransactionsPage
          transactions={transactions}
          accounts={accounts}
          money={money}
          today={today}
          onAddTransaction={() => openModal()}
          onEditTransaction={openEditModal}
          onDeleteTransaction={deleteTransaction}
        />
      )}

      {activePage === "Reports" && (
        <ReportsPage
          transactions={transactions}
          money={money}
          today={today}
          onAddTransaction={() => openModal()}
        />
      )}

      {activePage === "Accounts" && (
        <AccountsPage
          accounts={accounts}
          transactions={transactions}
          money={money}
          onAddAccount={addAccount}
          onDeleteAccount={deleteAccount}
          onAddTransactionForAccount={(accId) => openModal(accId)}
          onTransferFunds={openTransferModal}
        />
      )}

      {activePage === "Settings" && (
        <SettingsPage
          user={user}
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onLogout={onLogout}
          transactions={transactions}
          accounts={accounts}
          onImportBackup={importBackup}
          onClearTransactions={() => setTransactions([])}
        />
      )}

      <TransactionModal
        isOpen={showModal}
        editingId={editingId}
        type={type}
        description={description}
        amount={amount}
        category={category}
        accountId={accountId}
        toAccountId={toAccountId}
        date={date}
        currency={settings.currency}
        accounts={accounts}
        modalError={modalError}
        onClose={closeModal}
        onSubmit={saveTransaction}
        onChangeType={handleChangeModalType}
        onChangeDescription={setDescription}
        onChangeAmount={setAmount}
        onChangeCategory={setCategory}
        onChangeAccountId={setAccountId}
        onChangeToAccountId={setToAccountId}
        onChangeDate={setDate}
      />
    </div>
  );
}

function App() {
  const [currentUser, setCurrentUser] = useState(() => getCurrentSession());

  function handleLogout() {
    logout();
    setCurrentUser(null);
  }

  if (!currentUser) {
    return <AuthPage onAuthenticated={setCurrentUser} />;
  }

  return (
    <ZyledgerWorkspace
      key={currentUser.id}
      user={currentUser}
      onLogout={handleLogout}
      onUpdateUser={setCurrentUser}
    />
  );
}

export default App;
