import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";

const CURRENCIES = [
  { code: "NGN", label: "Nigerian Naira (NGN)" },
  { code: "USD", label: "US Dollar (USD)" },
  { code: "GBP", label: "British Pound (GBP)" },
  { code: "EUR", label: "Euro (EUR)" },
];

export default function BusinessSetupPage({ user, onCreateBusiness, onLogout }) {
  const [name, setName] = useState(user.businessName || "");
  const [currency, setCurrency] = useState("NGN");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onCreateBusiness(name, currency);
    } catch (createError) {
      setError(createError.message || "Could not create your business.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-setup-shell">
      <section className="auth-card">
        <div className="logo auth-setup-logo">
          <div className="logo-icon">Z</div>
          <span>Zyledger</span>
        </div>
        <div className="auth-card-heading">
          <h2>Create your business workspace</h2>
          <p>Business data is isolated from other businesses in your account.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="business-setup-name">Business name</label>
          <div className="auth-input-wrap">
            <ShieldCheck size={16} />
            <input
              id="business-setup-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              required
            />
          </div>

          <label htmlFor="business-setup-currency">Currency</label>
          <select
            id="business-setup-currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            {CURRENCIES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>

          {error && <p className="modal-error">{error}</p>}

          <button
            type="submit"
            className="submit-button auth-submit-btn"
            disabled={submitting}
          >
            <span>{submitting ? "Creating..." : "Create business"}</span>
            <ArrowRight size={17} />
          </button>
        </form>

        <p className="auth-footnote">
          Signed in as {user.email} ·{" "}
          <button type="button" className="auth-inline-link" onClick={onLogout}>
            Log out
          </button>
        </p>
      </section>
    </div>
  );
}
