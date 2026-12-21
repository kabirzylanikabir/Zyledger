import { Suspense, lazy, useEffect, useState } from "react";
import { Bot } from "lucide-react";

import Sidebar from "./components/Sidebar";
import {
  getCurrentSession,
  getLegacyUserId,
  getUserStorageKeys,
  logout,
  subscribeToAuthChanges,
} from "./utils/auth";
import { isSupabaseConfigured } from "./lib/supabase";
import {
  deleteRemoteAccount,
  listAccounts,
  saveAccount as saveRemoteAccount,
  upsertAccounts,
} from "./services/accounts";
import {
  createBusiness,
  listBusinessesForUser,
  updateBusiness,
} from "./services/businesses";
import {
  deleteRemoteContact,
  listContacts,
  saveRemoteContact,
  upsertContacts,
} from "./services/contacts";
import {
  deleteBusinessTransactions,
  deleteTransaction as deleteRemoteTransaction,
  listTransactions,
  saveTransaction as saveRemoteTransaction,
} from "./services/transactions";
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

const AuthPage = lazy(() => import("./components/AuthPage"));
const BusinessSetupPage = lazy(() => import("./components/BusinessSetupPage"));
const DashboardPage = lazy(() => import("./components/DashboardPage"));
const TransactionsPage = lazy(() => import("./components/TransactionsPage"));
const ReportsPage = lazy(() => import("./components/ReportsPage"));
const AccountsPage = lazy(() => import("./components/AccountsPage"));
const ContactsPage = lazy(() => import("./components/ContactsPage"));
const SettingsPage = lazy(() => import("./components/SettingsPage"));
const TransactionModal = lazy(() => import("./components/TransactionModal"));
const ZaybotDrawer = lazy(() => import("./components/ZaybotDrawer"));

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

function readWorkspaceStorage(key, legacyKey, fallback) {
  const saved = readStorage(key, null);
  if (saved !== null) return saved;
  return legacyKey ? readStorage(legacyKey, fallback) : fallback;
}

function ZyledgerWorkspace({
  user,
  business,
  businesses,
  onBusinessSelect,
  onBusinessUpdated,
  onLogout,
  authError,
}) {
  const storageKeys = getUserStorageKeys(
    user.id,
    business.id,
    getLegacyUserId(user.email)
  );
  const [activePage, setActivePage] = useState("Dashboard");
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState("");
  const [localTransactionCount, setLocalTransactionCount] = useState(0);
  const [accountsSupported, setAccountsSupported] = useState(false);
  const [contactsSupported, setContactsSupported] = useState(false);
  const [accounts, setAccounts] = useState(() => {
    const saved = readWorkspaceStorage(
      storageKeys.accounts,
      storageKeys.legacyAccounts,
      DEFAULT_ACCOUNTS
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_ACCOUNTS;
  });
  const [contacts, setContacts] = useState(() => {
    const saved = readWorkspaceStorage(
      storageKeys.contacts,
      storageKeys.legacyContacts,
      []
    );
    return Array.isArray(saved) ? saved : [];
  });
  const [settings, setSettings] = useState(() =>
    normalizeSettings(
      {
        ...readWorkspaceStorage(
          storageKeys.settings,
          storageKeys.legacySettings,
          {}
        ),
        ...(business.settings || {}),
        businessName: business.name,
        currency: business.currency,
      },
      business.name
    )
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
  const [showZaybot, setShowZaybot] = useState(false);

  const money = (value) => formatMoney(value, settings.currency);

  useEffect(() => {
    let active = true;
    const localAccountsSeed = readWorkspaceStorage(
      storageKeys.accounts,
      storageKeys.legacyAccounts,
      DEFAULT_ACCOUNTS
    );
    const localContactsSeed = readWorkspaceStorage(
      storageKeys.contacts,
      storageKeys.legacyContacts,
      []
    );

    Promise.all([
      listTransactions(business.id),
      listAccounts(business.id),
      listContacts(business.id),
    ])
      .then(async ([items, accountsResult, contactsResult]) => {
        if (!active) return;
        setTransactions(items);

        setAccountsSupported(accountsResult.supported);
        if (accountsResult.supported) {
          const accountsSeedKey = `zyledger-accounts-synced-${business.id}`;
          if (accountsResult.items.length > 0) {
            setAccounts(accountsResult.items);
          } else if (!localStorage.getItem(accountsSeedKey)) {
            const initialAccounts =
              Array.isArray(localAccountsSeed) && localAccountsSeed.length > 0
                ? localAccountsSeed
                : DEFAULT_ACCOUNTS;
            const seeded = await upsertAccounts(
              initialAccounts,
              business.id,
              user.id
            );
            if (!active) return;
            localStorage.setItem(accountsSeedKey, "1");
            if (seeded.length > 0) setAccounts(seeded);
          } else {
            const seeded = await upsertAccounts(
              DEFAULT_ACCOUNTS,
              business.id,
              user.id
            );
            if (!active) return;
            if (seeded.length > 0) setAccounts(seeded);
          }
        }

        setContactsSupported(contactsResult.supported);
        if (contactsResult.supported) {
          const contactsSeedKey = `zyledger-contacts-synced-${business.id}`;
          if (contactsResult.items.length > 0) {
            setContacts(contactsResult.items);
          } else if (
            !localStorage.getItem(contactsSeedKey) &&
            Array.isArray(localContactsSeed) &&
            localContactsSeed.length > 0
          ) {
            const seeded = await upsertContacts(
              localContactsSeed,
              business.id,
              user.id
            );
            if (!active) return;
            localStorage.setItem(contactsSeedKey, "1");
            setContacts(seeded);
          } else {
            setContacts([]);
          }
        }

        const raw = localStorage.getItem(storageKeys.transactions);
        if (!raw) {
          setLocalTransactionCount(0);
          return;
        }
        try {
          const localItems = JSON.parse(raw);
          if (!Array.isArray(localItems)) {
            throw new Error("Local transactions are not in the expected format.");
          }
          const migratedIds = new Set(
            items.map((item) => item._migrationSourceId).filter(Boolean)
          );
          setLocalTransactionCount(
            localItems.filter(
              (item) => !item?.id || !migratedIds.has(String(item.id))
            ).length
          );
        } catch (error) {
          setWorkspaceError(
            `Local transaction data could not be checked for migration: ${error.message}`
          );
        }
      })
      .catch((error) => {
        if (active) {
          setWorkspaceError(error.message || "Could not load business workspace.");
        }
      })
      .finally(() => {
        if (active) setTransactionsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    business.id,
    storageKeys.accounts,
    storageKeys.contacts,
    storageKeys.legacyAccounts,
    storageKeys.legacyContacts,
    storageKeys.transactions,
    user.id,
  ]);

  useEffect(() => {
    localStorage.setItem(storageKeys.accounts, JSON.stringify(accounts));
  }, [accounts, storageKeys.accounts]);

  useEffect(() => {
    localStorage.setItem(storageKeys.contacts, JSON.stringify(contacts));
  }, [contacts, storageKeys.contacts]);

  useEffect(() => {
    localStorage.setItem(storageKeys.settings, JSON.stringify(settings));
  }, [settings, storageKeys.settings]);

  async function handleSaveSettings(nextSettings) {
    const canManage = business.role === "owner" || business.role === "admin";
    const businessChanged =
      nextSettings.businessName !== business.name ||
      nextSettings.currency !== business.currency;
    if (businessChanged && !canManage) {
      throw new Error("Only business owners and admins can update business details.");
    }

    if (canManage) {
      const sharedSettings = {
        accountLabel: nextSettings.accountLabel,
        lowBalanceAlert: nextSettings.lowBalanceAlert,
        lowBalanceThreshold: nextSettings.lowBalanceThreshold,
        incomeCategories: nextSettings.incomeCategories,
        expenseCategories: nextSettings.expenseCategories,
      };
      const updatedBusiness = await updateBusiness(business.id, {
        name: nextSettings.businessName,
        currency: nextSettings.currency,
        settings: sharedSettings,
      });
      onBusinessUpdated(updatedBusiness);
    }

    setSettings(nextSettings);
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

  function openDraftModal(draft) {
    setEditingId(null);
    setModalError("");
    setType(draft.type || "expense");
    setDescription(draft.description || "");
    setAmount(draft.amount || "");
    setCategory(
      draft.category ||
        (draft.type === "income"
          ? settings.incomeCategories[0] || "Sales"
          : draft.type === "transfer"
          ? "Transfer"
          : settings.expenseCategories[0] || "Supplies")
    );
    const source = draft.accountId || accounts[0]?.id || "main";
    setAccountId(source);
    setToAccountId(
      draft.toAccountId ||
        accounts.find((acc) => acc.id !== source)?.id ||
        ""
    );
    setDate(draft.date || today);
    setStatus(draft.status === "unpaid" ? "unpaid" : "paid");
    setContactId(draft.contactId || "");
    setPaymentMethod(draft.paymentMethod || "");
    setReference(draft.reference || "");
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

  async function saveTransaction(e) {
    e.preventDefault();
    setModalError("");

    if (
      !description.trim() ||
      !amount ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0
    ) {
      setModalError("Enter a description and an amount greater than zero.");
      return;
    }

    const sourceAccountId = accountId || accounts[0]?.id || "main";
    if (type === "transfer" && (!toAccountId || sourceAccountId === toAccountId)) {
      setModalError("Please select two different accounts for a transfer.");
      return;
    }

    const settled = type === "transfer" || status !== "unpaid";
    const entry = {
      ...(editingId ? { id: editingId } : {}),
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

    try {
      const saved = await saveRemoteTransaction(entry, business.id, user.id);
      setTransactions((previous) =>
        editingId
          ? previous.map((item) => (item.id === editingId ? saved : item))
          : [saved, ...previous]
      );
      if (!editingId) {
        setNotificationsRead(false);
      }
      setWorkspaceError("");
      closeModal();
    } catch (error) {
      setModalError(error.message || "Could not save this transaction.");
    }
  }

  async function deleteTransaction(id) {
    try {
      await deleteRemoteTransaction(id, business.id);
      setTransactions((previous) => previous.filter((item) => item.id !== id));
      setWorkspaceError("");
    } catch (error) {
      setWorkspaceError(error.message || "Could not delete this transaction.");
    }
  }

  async function toggleTransactionStatus(id) {
    const item = transactions.find((transaction) => transaction.id === id);
    if (!item || item.type === "transfer") return;

    try {
      const updated = await saveRemoteTransaction(
        { ...item, status: item.status === "unpaid" ? "paid" : "unpaid" },
        business.id,
        user.id
      );
      setTransactions((previous) =>
        previous.map((transaction) => (transaction.id === id ? updated : transaction))
      );
      setNotificationsRead(false);
      setWorkspaceError("");
    } catch (error) {
      setWorkspaceError(error.message || "Could not update transaction status.");
    }
  }

  async function saveContact(contact, isNew = false) {
    const exists = contacts.some((item) => item.id === contact.id);
    const savedContact = contactsSupported
      ? await saveRemoteContact(contact, business.id, user.id, {
          isNew: isNew || !exists,
        })
      : contact;

    setContacts((previous) =>
      exists
        ? previous.map((item) => (item.id === savedContact.id ? savedContact : item))
        : [...previous, savedContact]
    );
  }

  async function deleteContact(id) {
    const updates = transactions.filter((item) => item.contactId === id);
    try {
      const saved = await Promise.all(
        updates.map((item) =>
          saveRemoteTransaction(
            { ...item, contactId: undefined },
            business.id,
            user.id
          )
        )
      );
      if (contactsSupported) {
        await deleteRemoteContact(id, business.id);
      }
      const savedById = new Map(saved.map((item) => [item.id, item]));
      setTransactions((previous) =>
        previous.map((item) => savedById.get(item.id) || item)
      );
      setContacts((previous) => previous.filter((item) => item.id !== id));
      setWorkspaceError("");
    } catch (error) {
      setWorkspaceError(
        `Could not remove the contact from all linked transactions: ${error.message}`
      );
      throw error;
    }
  }

  async function saveAccount(account, isNew = false) {
    const exists = accounts.some((acc) => acc.id === account.id);
    const savedAccount = accountsSupported
      ? await saveRemoteAccount(account, business.id, user.id, {
          isNew: isNew || !exists,
        })
      : account;

    setAccounts((previous) =>
      exists
        ? previous.map((acc) => (acc.id === savedAccount.id ? savedAccount : acc))
        : [...previous, savedAccount]
    );
  }

  async function deleteAccount(id) {
    const fallbackId = accounts.find((acc) => acc.id !== id)?.id || "main";
    const invalidTransfers = transactions.filter(
      (item) =>
        item.type === "transfer" &&
        ((item.accountId === id && item.toAccountId === fallbackId) ||
          (item.toAccountId === id && item.accountId === fallbackId))
    );
    if (invalidTransfers.length) {
      const message =
        "This account is part of a transfer with the remaining account. Edit or remove that transfer before deleting the account.";
      setWorkspaceError(message);
      return;
    }

    const updates = transactions
      .filter((item) => item.accountId === id || item.toAccountId === id)
      .map((item) => ({
        ...item,
        accountId: item.accountId === id ? fallbackId : item.accountId,
        toAccountId: item.toAccountId === id ? fallbackId : item.toAccountId,
      }));
    try {
      const saved = await Promise.all(
        updates.map((item) =>
          saveRemoteTransaction(item, business.id, user.id)
        )
      );
      if (accountsSupported) {
        await deleteRemoteAccount(id, business.id);
      }
      const savedById = new Map(saved.map((item) => [item.id, item]));
      setTransactions((previous) =>
        previous.map((item) => savedById.get(item.id) || item)
      );
      setAccounts((previous) => previous.filter((acc) => acc.id !== id));
      setWorkspaceError("");
    } catch (error) {
      setWorkspaceError(
        `Could not move all transactions off this account: ${error.message}`
      );
      throw error;
    }
  }

  async function importBackup({
    transactions: importedTransactions,
    accounts: importedAccounts,
    contacts: importedContacts,
    settings: importedSettings,
  }) {
    if (importedAccounts && importedAccounts.length > 0) {
      const existingIds = new Set(accounts.map((acc) => acc.id));
      const newAccounts = importedAccounts.filter(
        (acc) => !existingIds.has(acc.id)
      );
      if (newAccounts.length > 0) {
        const persisted = accountsSupported
          ? await upsertAccounts(newAccounts, business.id, user.id)
          : newAccounts;
        setAccounts((previous) => [...previous, ...persisted]);
      }
    }

    if (Array.isArray(importedContacts) && importedContacts.length > 0) {
      const existingIds = new Set(contacts.map((item) => item.id));
      const newContacts = importedContacts.filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          !existingIds.has(item.id)
      );
      if (newContacts.length > 0) {
        const persisted = contactsSupported
          ? await upsertContacts(newContacts, business.id, user.id)
          : newContacts;
        setContacts((previous) => [...previous, ...persisted]);
      }
    }

    if (importedSettings) {
      setSettings((previous) =>
        normalizeSettings(
          {
            ...previous,
            ...importedSettings,
            businessName: business.name,
            currency: business.currency,
          },
          business.name
        )
      );
    }

    const defaultAccId =
      importedAccounts?.[0]?.id || accounts[0]?.id || "main";
    const existingIds = new Set(
      transactions
        .flatMap((item) => [item.id, item._migrationSourceId])
        .filter(Boolean)
    );
    const normalized = importedTransactions
      .map((item) => {
        const sourceId = String(item.id || crypto.randomUUID());
        return {
          id: sourceId,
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
          _migrationSourceId: sourceId,
        };
      })
      .filter(
        (item) =>
          item._migrationSourceId &&
          !existingIds.has(item._migrationSourceId) &&
          !existingIds.has(item.id)
      );

    const saved = [];
    try {
      for (const item of normalized) {
        const newEntry = { ...item, id: undefined };
        saved.push(
          await saveRemoteTransaction(newEntry, business.id, user.id)
        );
      }
    } catch (error) {
      if (saved.length) {
        setTransactions((previous) => [...saved, ...previous]);
      }
      throw new Error(
        `Imported ${saved.length} transactions before stopping: ${error.message}`,
        { cause: error }
      );
    }
    if (saved.length) setTransactions((previous) => [...saved, ...previous]);
    setNotificationsRead(false);
    return saved.length;
  }

  async function migrateLocalTransactions() {
    const raw = localStorage.getItem(storageKeys.transactions);
    if (!raw) return 0;

    let localItems;
    try {
      localItems = JSON.parse(raw);
    } catch {
      throw new Error(
        "Local transactions are not valid JSON. Export a backup and repair the source before retrying."
      );
    }
    if (!Array.isArray(localItems)) {
      throw new Error("Local transactions are not in the expected list format.");
    }

    const alreadyMigrated = new Set(
      transactions.map((item) => item._migrationSourceId).filter(Boolean)
    );
    if (localItems.some((item) => !item?.id)) {
      throw new Error(
        "Some local transactions do not have an ID. Export a JSON backup before migrating."
      );
    }
    const localIds = localItems.map((item) => String(item.id));
    if (new Set(localIds).size !== localIds.length) {
      throw new Error(
        "Local transactions contain duplicate IDs. Export a backup and resolve duplicates before migrating."
      );
    }
    const pending = localItems.filter(
      (item) => !alreadyMigrated.has(String(item.id))
    );

    const copied = [];
    try {
      for (const item of pending) {
        const entry = {
          ...item,
          id: undefined,
          date: item.date || item.transaction_date,
          accountId: item.accountId || accounts[0]?.id || "main",
          _migrationSourceId: String(item.id),
        };
        copied.push(
          await saveRemoteTransaction(entry, business.id, user.id)
        );
      }
    } catch (error) {
      if (copied.length) {
        setTransactions((previous) => [...copied, ...previous]);
      }
      throw new Error(
        `Copied ${copied.length} transactions before stopping. The source data is untouched; retrying will skip copied records. ${error.message}`,
        { cause: error }
      );
    }

    if (copied.length) setTransactions((previous) => [...copied, ...previous]);
    setLocalTransactionCount(0);
    setNotificationsRead(false);
    return copied.length;
  }

  async function clearBusinessTransactions() {
    await deleteBusinessTransactions(business.id, user.id);
    setTransactions((previous) =>
      previous.filter((item) => item.createdBy !== user.id)
    );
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
        businesses={businesses}
        activeBusinessId={business.id}
        onSelectBusiness={onBusinessSelect}
      />

      {(workspaceError || authError) && (
        <div className="workspace-error" role="alert">
          {workspaceError || authError}
        </div>
      )}
      {transactionsLoading && (
        <div className="workspace-loading" role="status">
          Loading business transactions…
        </div>
      )}

      <Suspense
        fallback={
          <div className="workspace-loading" role="status">
            Loading view…
          </div>
        }
      >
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
            onSaveAccount={saveAccount}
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
            onClearTransactions={clearBusinessTransactions}
            userTransactionCount={
              transactions.filter((item) => item.createdBy === user.id).length
            }
            onMigrateLocalTransactions={migrateLocalTransactions}
            localTransactionCount={localTransactionCount}
            canManageBusiness={
              business.role === "owner" || business.role === "admin"
            }
            cloudSyncEnabled={accountsSupported && contactsSupported}
          />
        )}

        {showModal && (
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
        )}

        {showZaybot && (
          <ZaybotDrawer
            isOpen={showZaybot}
            onClose={() => setShowZaybot(false)}
            business={business}
            accounts={accounts}
            contacts={contacts}
            transactions={transactions}
            settings={settings}
            today={today}
            money={money}
            onOpenDraft={openDraftModal}
            onNavigate={navigateTo}
          />
        )}
      </Suspense>

      <button
        type="button"
        className="zaybot-fab print-hide"
        onClick={() => setShowZaybot(true)}
        aria-label="Ask Zaybot AI Assistant"
      >
        <Bot size={19} />
        <span>Ask Zaybot</span>
      </button>
    </div>
  );
}

function App() {
  const [auth, setAuth] = useState({
    loading: true,
    user: null,
    recoveryPending: false,
    error: "",
  });
  const [businesses, setBusinesses] = useState([]);
  const [businessesLoadedUserId, setBusinessesLoadedUserId] = useState(null);
  const [businessesError, setBusinessesError] = useState("");
  const [activeBusinessId, setActiveBusinessId] = useState("");
  const businessesLoading =
    Boolean(auth.user) && businessesLoadedUserId !== auth.user.id;
  const currentUserId = auth.user?.id;

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setAuth({
        loading: false,
        user: null,
        recoveryPending: false,
        error:
          "Supabase is not configured. Copy .env.example to .env.local and set the project URL and anon key.",
      });
      return undefined;
    }

    let active = true;
    let unsubscribe;
    try {
      unsubscribe = subscribeToAuthChanges((user, event) => {
        if (!active) return;
        if (!user) {
          setBusinesses([]);
          setBusinessesLoadedUserId(null);
          setActiveBusinessId("");
          setBusinessesError("");
        }
        setAuth({
          loading: false,
          user,
          recoveryPending: event === "PASSWORD_RECOVERY",
          error: "",
        });
      });
      getCurrentSession()
        .then((user) => {
          if (active) {
            setAuth((previous) => ({
              ...previous,
              loading: false,
              user,
              error: "",
            }));
          }
        })
        .catch((error) => {
          if (active) {
            setAuth({
              loading: false,
              user: null,
              recoveryPending: false,
              error: error.message || "Could not restore the Supabase session.",
            });
          }
        });
    } catch (error) {
      setAuth({
        loading: false,
        user: null,
        recoveryPending: false,
        error: error.message || "Could not initialize Supabase authentication.",
      });
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) {
      return undefined;
    }

    let active = true;
    listBusinessesForUser(currentUserId)
      .then((items) => {
        if (!active) return;
        setBusinesses(items);
        setBusinessesError("");
        const preferredId = localStorage.getItem(
          `zyledger-active-business-${currentUserId}`
        );
        const selectedId =
          items.find((item) => item.id === preferredId)?.id ||
          items[0]?.id ||
          "";
        setActiveBusinessId(selectedId);
        const legacyBusinessKey = `zyledger-legacy-business-${currentUserId}`;
        if (selectedId && !localStorage.getItem(legacyBusinessKey)) {
          localStorage.setItem(legacyBusinessKey, selectedId);
        }
      })
      .catch((error) => {
        if (active) {
          setBusinessesError(
            error.message || "Could not load your business memberships."
          );
        }
      })
      .finally(() => {
        if (active) setBusinessesLoadedUserId(currentUserId);
      });

    return () => {
      active = false;
    };
  }, [currentUserId]);

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      setAuth((previous) => ({
        ...previous,
        error: error.message || "Could not log out from Supabase.",
      }));
    }
  }

  async function handleCreateBusiness(name, currency) {
    const business = await createBusiness(name, currency, auth.user.id);
    setBusinesses((previous) => [...previous, business]);
    setActiveBusinessId(business.id);
    localStorage.setItem(`zyledger-active-business-${auth.user.id}`, business.id);
    const legacyBusinessKey = `zyledger-legacy-business-${auth.user.id}`;
    if (!localStorage.getItem(legacyBusinessKey)) {
      localStorage.setItem(legacyBusinessKey, business.id);
    }
  }

  function handleBusinessSelect(businessId) {
    setActiveBusinessId(businessId);
    localStorage.setItem(
      `zyledger-active-business-${auth.user.id}`,
      businessId
    );
  }

  function handleBusinessUpdated(updatedBusiness) {
    setBusinesses((previous) =>
      previous.map((item) =>
        item.id === updatedBusiness.id
          ? { ...item, ...updatedBusiness }
          : item
      )
    );
  }

  if (auth.loading) {
    return (
      <div className="auth-setup-shell" role="status">
        <p>Restoring your secure session…</p>
      </div>
    );
  }

  if (!auth.user || auth.recoveryPending) {
    return (
      <Suspense
        fallback={
          <div className="auth-setup-shell" role="status">
            <p>Loading sign-in…</p>
          </div>
        }
      >
        <AuthPage
          onAuthenticated={(user) =>
            setAuth((previous) => ({ ...previous, user, error: "" }))
          }
          initialError={auth.error}
          recoveryPending={auth.recoveryPending}
          onRecoveryHandled={() =>
            setAuth((previous) => ({ ...previous, recoveryPending: false }))
          }
        />
      </Suspense>
    );
  }

  if (businessesLoading) {
    return (
      <div className="auth-setup-shell" role="status">
        <p>Loading your business workspaces…</p>
      </div>
    );
  }

  if (businessesError) {
    return (
      <div className="auth-setup-shell">
        <section className="auth-card">
          <div className="auth-card-heading">
            <h2>Could not load your workspace</h2>
            <p className="modal-error" role="alert">
              {businessesError}
            </p>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
          <button
            type="button"
            className="auth-inline-link"
            onClick={handleLogout}
          >
            Log out
          </button>
        </section>
      </div>
    );
  }

  if (businesses.length === 0) {
    return (
      <Suspense
        fallback={
          <div className="auth-setup-shell" role="status">
            <p>Loading business setup…</p>
          </div>
        }
      >
        <BusinessSetupPage
          user={auth.user}
          onCreateBusiness={handleCreateBusiness}
          onLogout={handleLogout}
        />
      </Suspense>
    );
  }

  const activeBusiness =
    businesses.find((item) => item.id === activeBusinessId) || businesses[0];

  return (
    <ZyledgerWorkspace
      key={`${auth.user.id}-${activeBusiness.id}`}
      user={auth.user}
      business={activeBusiness}
      businesses={businesses}
      onBusinessSelect={handleBusinessSelect}
      onBusinessUpdated={handleBusinessUpdated}
      onLogout={handleLogout}
      authError={auth.error}
    />
  );
}

export default App;
