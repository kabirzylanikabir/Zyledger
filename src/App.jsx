import { useEffect, useState } from "react";

import AuthPage from "./components/AuthPage";
import Sidebar from "./components/Sidebar";
import DashboardPage from "./components/DashboardPage";
import TransactionsPage from "./components/TransactionsPage";
import ReportsPage from "./components/ReportsPage";
import AccountsPage from "./components/AccountsPage";
import ContactsPage from "./components/ContactsPage";
import SettingsPage from "./components/SettingsPage";
import TransactionModal from "./components/TransactionModal";
import {
  getCurrentSession,
  getUserStorageKeys,
  logout,
  updateSessionBusinessName,
} from "./utils/auth";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  normalizeCategoryList,
} from "./utils/categories";
import { formatMoney, getLocalToday } from "./utils/formatters";
import {
  computeAccountStats,
  computeOutstanding,
} from "./utils/ledger";
import "./App.css";

const DEFAULT_ACCOUNTS = [
  { id: "main", name: "Main Business Account", type: "Bank", openingBalance: 0 },
];

const DEFAULT_SETTINGS = {
  businessName: "My Business",
  accountLabel: "Business account",
  currency: "NGN",
  lowBalanceAlert: true,
  lowBalanceThreshold: 0,
  incomeCategories: DEFAULT_INCOME_CATEGORIES,
  expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
};

function normalizeSettings(saved, businessName) {
  const merged = {
    ...DEFAULT_SETTINGS,
    businessName: businessName || DEFAULT_SETTINGS.businessName,
    ...saved,
  };
  return {
    ...merged,
    lowBalanceThreshold: Number.isFinite(Number(merged.lowBalanceThreshold))
      ? Number(merged.lowBalanceThreshold)
      : 0,
    incomeCategories: normalizeCategoryList(
      merged.incomeCategories,
      DEFAULT_INCOME_CATEGORIES
    ),
    expenseCategories: normalizeCategoryList(
      merged.expenseCategories,
      DEFAULT_EXPENSE_CATEGORIES
    ),
  };
}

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
  const [contacts, setContacts] = useState(() => {
    const saved = readStorage(storageKeys.contacts, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [settings, setSettings] = useState(() =>
    normalizeSettings(readStorage(storageKeys.settings, {}), user.businessName)
  );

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
  const [status, setStatus] = useState("paid");
  const [contactId, setContactId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [reference, setReference] = useState("");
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
    localStorage.setItem(storageKeys.contacts, JSON.stringify(contacts));
  }, [contacts, storageKeys.contacts]);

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

  const accountStats = computeAccountStats(accounts, transactions);
  const cashBalance = accountStats.reduce(
    (sum, account) => sum + account.currentBalance,
    0
  );
  const outstanding = computeOutstanding(transactions);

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
    setCategory(settings.incomeCategories[0] || "Sales");
    setDate(today);
    setStatus("paid");
    setContactId("");
    setPaymentMethod("");
    setReference("");
  }

  function openModal(preferredAccountId) {
    setEditingId(null);
    setModalError("");
    setType("income");
    setCategory(settings.incomeCategories[0] || "Sales");
    setDescription("");
    setAmount("");
    setDate(today);
    setStatus("paid");
    setContactId("");
    setPaymentMethod("");
    setReference("");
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
    setStatus("paid");
    setContactId("");
    setPaymentMethod("");
    setReference("");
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
    setStatus(item.status === "unpaid" ? "unpaid" : "paid");
    setContactId(item.contactId || "");
    setPaymentMethod(item.paymentMethod || "");
    setReference(item.reference || "");
    setShowModal(true);
  }

  function handleChangeModalType(nextType) {
    setType(nextType);
    setModalError("");
    if (nextType === "income") {
      setCategory(settings.incomeCategories[0] || "Sales");
    } else if (nextType === "expense") {
      setCategory(settings.expenseCategories[0] || "Supplies");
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

    const settled = type === "transfer" || status !== "unpaid";
    const entry = {
      id: editingId || crypto.randomUUID(),
      type,
      description: description.trim(),
      amount: Number(amount),
      category: type === "transfer" ? "Transfer" : category,
      accountId: sourceAccountId,
      ...(type === "transfer" ? { toAccountId } : {}),
      date,
      status: settled ? "paid" : "unpaid",
      ...(type !== "transfer" && contactId ? { contactId } : {}),
      ...(type !== "transfer" && settled && paymentMethod
        ? { paymentMethod }
        : {}),
      ...(type !== "transfer" && reference.trim()
        ? { reference: reference.trim() }
        : {}),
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

  function toggleTransactionStatus(id) {
    setTransactions((previous) =>
      previous.map((item) => {
        if (item.id !== id || item.type === "transfer") return item;
        return {
          ...item,
          status: item.status === "unpaid" ? "paid" : "unpaid",
        };
      })
    );
    setNotificationsRead(false);
  }

  function saveContact(contact) {
    setContacts((previous) => {
      const exists = previous.some((item) => item.id === contact.id);
      if (exists) {
        return previous.map((item) => (item.id === contact.id ? contact : item));
      }
      return [...previous, contact];
    });
  }

  function deleteContact(id) {
    setContacts((previous) => previous.filter((item) => item.id !== id));
    setTransactions((previous) =>
      previous.map((item) =>
        item.contactId === id ? { ...item, contactId: undefined } : item
      )
    );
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
    contacts: importedContacts,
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

    if (Array.isArray(importedContacts) && importedContacts.length > 0) {
      setContacts((previous) => {
        const existingIds = new Set(previous.map((item) => item.id));
        const next = importedContacts.filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            !existingIds.has(item.id)
        );
        return [...previous, ...next];
      });
    }

    if (importedSettings) {
      setSettings((previous) =>
        normalizeSettings(
          { ...previous, ...importedSettings },
          previous.businessName
        )
      );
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
          status: item.status === "unpaid" ? "unpaid" : "paid",
          ...(item.contactId ? { contactId: item.contactId } : {}),
          ...(item.paymentMethod ? { paymentMethod: item.paymentMethod } : {}),
          ...(item.reference ? { reference: String(item.reference) } : {}),
        }))
        .filter((item) => !existingIds.has(item.id));
      return [...normalized, ...previous];
    });
    setNotificationsRead(false);
  }

  const notifications = [];
  if (settings.lowBalanceAlert) {
    const threshold = Number(settings.lowBalanceThreshold) || 0;
    for (const account of accountStats) {
      if (account.currentBalance < threshold) {
        notifications.push({
          id: `low-${account.id}`,
          title: `${account.name} is low`,
          detail: `Balance is ${money(account.currentBalance)}, below ${money(threshold)}.`,
          tone: "warning",
        });
      }
    }
  }
  if (outstanding.unpaidCount > 0) {
    notifications.push({
      id: "unpaid",
      title: "Unpaid entries",
      detail: `${money(outstanding.owedToYou)} is owed to you. You owe ${money(outstanding.youOwe)}.`,
      tone: "income",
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
          contacts={contacts}
          cashBalance={cashBalance}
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
          onOpenContacts={() => navigateTo("Contacts")}
        />
      )}

      {activePage === "Transactions" && (
        <TransactionsPage
          transactions={transactions}
          accounts={accounts}
          contacts={contacts}
          money={money}
          today={today}
          onAddTransaction={() => openModal()}
          onEditTransaction={openEditModal}
          onDeleteTransaction={deleteTransaction}
          onToggleStatus={toggleTransactionStatus}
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

      {activePage === "Contacts" && (
        <ContactsPage
          contacts={contacts}
          transactions={transactions}
          money={money}
          onSaveContact={saveContact}
          onDeleteContact={deleteContact}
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
          contacts={contacts}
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
        contacts={contacts}
        incomeCategories={settings.incomeCategories}
        expenseCategories={settings.expenseCategories}
        status={status}
        contactId={contactId}
        paymentMethod={paymentMethod}
        reference={reference}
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
        onChangeStatus={setStatus}
        onChangeContactId={setContactId}
        onChangePaymentMethod={setPaymentMethod}
        onChangeReference={setReference}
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
