import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  FilePlus2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";

import { askZaybot } from "../services/zaybot";
import { buildLedgerContext } from "../utils/zaybot";

const STARTER_PROMPTS = [
  "Summarize this month's performance",
  "Who owes me money right now?",
  "Log a 15,000 expense for fuel today",
  "How do unpaid entries and transfers work?",
];

export default function ZaybotDrawer({
  isOpen,
  onClose,
  business,
  accounts,
  contacts,
  transactions,
  settings,
  today,
  money,
  onOpenDraft,
  onNavigate,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    inputRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  if (!isOpen) return null;

  const accountNames = new Map(accounts.map((acc) => [acc.id, acc.name]));
  const contactNames = new Map(contacts.map((item) => [item.id, item.name]));

  async function sendPrompt(promptText) {
    const cleanText = String(promptText || "").trim();
    if (!cleanText || loading) return;

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: cleanText,
    };
    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const ledgerContext = buildLedgerContext({
        businessName: settings.businessName || business.name,
        currency: settings.currency || business.currency,
        accounts,
        contacts,
        transactions,
        incomeCategories: settings.incomeCategories,
        expenseCategories: settings.expenseCategories,
        today,
      });

      const response = await askZaybot({
        businessId: business.id,
        messages: nextHistory.map((item) => ({
          role: item.role,
          content: item.content,
        })),
        ledgerContext,
        draftOptions: {
          accounts,
          contacts,
          incomeCategories: settings.incomeCategories,
          expenseCategories: settings.expenseCategories,
          today,
        },
      });

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.reply,
          draft: response.draft,
          navigateTo: response.navigateTo,
          suggestedFollowUps: response.suggestedFollowUps,
        },
      ]);
    } catch (err) {
      setMessages(messages);
      setInput(cleanText);
      setError(err.message || "Could not get a response from Zaybot.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendPrompt(input);
  }

  function formatDraftAccount(draft) {
    const fromName = accountNames.get(draft.accountId) || draft.accountId;
    if (draft.type === "transfer" && draft.toAccountId) {
      const toName = accountNames.get(draft.toAccountId) || draft.toAccountId;
      return `${fromName} → ${toName}`;
    }
    return fromName;
  }

  const latestAssistantId = [...messages]
    .reverse()
    .find((item) => item.role === "assistant")?.id;

  return (
    <div className="zaybot-backdrop print-hide" onClick={onClose}>
      <aside
        className="zaybot-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Zaybot AI Assistant"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="zaybot-header">
          <div className="zaybot-identity">
            <div className="zaybot-avatar" aria-hidden="true">
              <Bot size={20} />
            </div>
            <div>
              <h3>Zaybot</h3>
              <p>AI ledger assistant for {settings.businessName || business.name}</p>
            </div>
          </div>

          <div className="zaybot-header-actions">
            {messages.length > 0 && (
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setMessages([]);
                  setError("");
                }}
                aria-label="New conversation"
                title="Clear conversation"
              >
                <RotateCcw size={16} />
              </button>
            )}
            <button
              type="button"
              className="close-button"
              onClick={onClose}
              aria-label="Close Zaybot"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="zaybot-messages" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="zaybot-welcome">
              <div className="zaybot-welcome-badge">
                <Sparkles size={15} />
                <span>Ask Zaybot anything</span>
              </div>
              <h4>Your Zyledger assistant</h4>
              <p>
                Ask about your cash balances, profit, unpaid invoices, or describe
                a transaction in plain English to draft it in the form.
              </p>

              <div className="zaybot-prompt-grid">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="zaybot-prompt-chip"
                    onClick={() => sendPrompt(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`zaybot-message ${message.role}`}
              >
                <div className="zaybot-bubble">
                  <p className="zaybot-text">{message.content}</p>

                  {message.draft && (
                    <div className="zaybot-draft-card">
                      <div className="zaybot-draft-top">
                        <span className={`type-badge ${message.draft.type}`}>
                          {message.draft.type}
                        </span>
                        {message.draft.type !== "transfer" && (
                          <span
                            className={`type-badge ${
                              message.draft.status === "unpaid"
                                ? "unpaid"
                                : "paid"
                            }`}
                          >
                            {message.draft.status}
                          </span>
                        )}
                      </div>

                      <div className="zaybot-draft-main">
                        <strong>
                          {message.draft.description || "Untitled entry"}
                        </strong>
                        {message.draft.amount && (
                          <span
                            className={
                              message.draft.type === "income"
                                ? "income-amount"
                                : message.draft.type === "expense"
                                ? "expense-amount"
                                : "transfer-amount"
                            }
                          >
                            {money(Number(message.draft.amount))}
                          </span>
                        )}
                      </div>

                      <div className="zaybot-draft-meta">
                        <span>{message.draft.category}</span>
                        <span>{formatDraftAccount(message.draft)}</span>
                        {message.draft.contactId &&
                          contactNames.get(message.draft.contactId) && (
                            <span>
                              {contactNames.get(message.draft.contactId)}
                            </span>
                          )}
                        <span>{message.draft.date}</span>
                      </div>

                      <button
                        type="button"
                        className="submit-button zaybot-draft-btn"
                        onClick={() => onOpenDraft(message.draft)}
                      >
                        <FilePlus2 size={15} />
                        Review &amp; Save in Form
                      </button>
                    </div>
                  )}

                  {message.navigateTo && (
                    <button
                      type="button"
                      className="secondary-button zaybot-nav-btn"
                      onClick={() => {
                        onNavigate(message.navigateTo);
                        onClose();
                      }}
                    >
                      <span>Open {message.navigateTo}</span>
                      <ArrowRight size={14} />
                    </button>
                  )}

                  {message.id === latestAssistantId &&
                    message.suggestedFollowUps?.length > 0 && (
                      <div className="zaybot-followups">
                        {message.suggestedFollowUps.map((followUp) => (
                          <button
                            key={followUp}
                            type="button"
                            className="zaybot-prompt-chip compact"
                            disabled={loading}
                            onClick={() => sendPrompt(followUp)}
                          >
                            {followUp}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="zaybot-message assistant">
              <div className="zaybot-bubble zaybot-thinking">
                Zaybot is analyzing your ledger…
              </div>
            </div>
          )}

          {error && (
            <p className="modal-error zaybot-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <form className="zaybot-input-bar" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Zaybot or describe a transaction..."
            maxLength={2000}
            disabled={loading}
          />
          <button
            type="submit"
            className="add-button zaybot-send-btn"
            disabled={loading || !input.trim()}
            aria-label="Send message to Zaybot"
          >
            <Send size={16} />
          </button>
        </form>
      </aside>
    </div>
  );
}
