import { useState } from "react";
import {
  ArrowRight,
  ChartNoAxesCombined,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";

import {
  login,
  sendPasswordRecovery,
  signUp,
  updatePassword,
} from "../utils/auth";

export default function AuthPage({
  onAuthenticated,
  initialError = "",
  recoveryPending = false,
  onRecoveryHandled,
}) {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const currentMode = recoveryPending ? "reset" : mode;

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setMessage("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (
      (currentMode === "signup" || currentMode === "reset") &&
      password !== confirmPassword
    ) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (currentMode === "login") {
        onAuthenticated(await login({ email, password }));
      } else if (currentMode === "signup") {
        const result = await signUp({ fullName, businessName, email, password });
        if (result.session) {
          onAuthenticated(result.user);
        } else {
          setMessage(
            "Check your email to confirm your account, then log in to continue."
          );
        }
      } else if (currentMode === "forgot") {
        await sendPasswordRecovery(email);
        setMessage("If an account exists for that email, a recovery link has been sent.");
      } else {
        await updatePassword(password);
        setMessage("Your password has been updated. You can now sign in.");
        setMode("login");
        onRecoveryHandled?.();
      }
    } catch (err) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const isReset = currentMode === "reset";
  const isEmailMode =
    currentMode === "login" ||
    currentMode === "signup" ||
    currentMode === "forgot";

  return (
    <div className="auth-shell">
      <div className="auth-container">
        <section className="auth-brand-panel">
          <div className="auth-brand-top">
            <div className="logo">
              <div className="logo-icon">Z</div>
              <span>Zyledger</span>
            </div>

            <h1>Simple, clear bookkeeping for your business.</h1>
            <p className="auth-tagline">
              Track income, expenses, multi-wallet balances, and Profit &amp;
              Loss statements from one focused workspace.
            </p>

            <ul className="auth-highlights">
              <li>
                <div className="auth-highlight-icon">
                  <Wallet size={17} />
                </div>
                <div>
                  <strong>Multi-Account Tracking</strong>
                  <span>Manage bank, cash, and mobile money balances.</span>
                </div>
              </li>

              <li>
                <div className="auth-highlight-icon">
                  <ChartNoAxesCombined size={17} />
                </div>
                <div>
                  <strong>Instant Profit &amp; Loss</strong>
                  <span>View category breakdowns and export statements.</span>
                </div>
              </li>

              <li>
                <div className="auth-highlight-icon">
                  <FileText size={17} />
                </div>
                <div>
                  <strong>Portable Backups</strong>
                  <span>Export CSV ledgers and full JSON backups anytime.</span>
                </div>
              </li>
            </ul>
          </div>

          <div className="auth-brand-footer">
            <span className="founder-mark" aria-hidden="true">
              KZ
            </span>
            <div className="founder-copy">
              <span className="founder-kicker">Founded &amp; developed by</span>
              <span className="founder-name">Kabir Zylani Kabir</span>
            </div>
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-card">
            {!isReset && currentMode !== "forgot" && (
              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={currentMode === "login"}
                  className={currentMode === "login" ? "active" : ""}
                  onClick={() => switchMode("login")}
                >
                  Log in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={currentMode === "signup"}
                  className={currentMode === "signup" ? "active" : ""}
                  onClick={() => switchMode("signup")}
                >
                  Sign up
                </button>
              </div>
            )}

            <div className="auth-card-heading">
              <h2>
                {currentMode === "login"
                  ? "Welcome back"
                  : currentMode === "signup"
                  ? "Create your account"
                  : currentMode === "forgot"
                  ? "Reset your password"
                  : "Choose a new password"}
              </h2>
              <p>
                {currentMode === "login"
                  ? "Sign in to access your Zyledger workspace."
                  : currentMode === "signup"
                  ? "Set up your business ledger in seconds."
                  : currentMode === "forgot"
                  ? "We’ll email you a secure password recovery link."
                  : "Enter and confirm your new password."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {currentMode === "signup" && (
                <>
                  <label htmlFor="auth-fullname">Full name</label>
                  <div className="auth-input-wrap">
                    <User size={16} />
                    <input
                      id="auth-fullname"
                      type="text"
                      placeholder="e.g. Kabir Zylani"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      maxLength={120}
                      required
                    />
                  </div>

                  <label htmlFor="auth-business">Business name</label>
                  <div className="auth-input-wrap">
                    <ShieldCheck size={16} />
                    <input
                      id="auth-business"
                      type="text"
                      placeholder="e.g. Zylani Ventures"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      maxLength={120}
                    />
                  </div>
                </>
              )}

              {isEmailMode && (
                <>
                  <label htmlFor="auth-email">Email address</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} />
                    <input
                      id="auth-email"
                      type="email"
                      placeholder="you@business.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {(currentMode === "login" || currentMode === "signup" || isReset) && (
                <>
                  <label htmlFor="auth-password">
                    {isReset ? "New password" : "Password"}
                  </label>
                  <div className="auth-input-wrap">
                    <Lock size={16} />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      placeholder={
                        currentMode === "signup" || isReset
                          ? "At least 6 characters"
                          : "Enter password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </>
              )}

              {(currentMode === "signup" || isReset) && (
                <>
                  <label htmlFor="auth-confirm-password">Confirm password</label>
                  <div className="auth-input-wrap">
                    <Lock size={16} />
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={6}
                      required
                    />
                  </div>
                </>
              )}

              {currentMode === "login" && (
                <button
                  type="button"
                  className="auth-inline-link auth-forgot-link"
                  onClick={() => switchMode("forgot")}
                >
                  Forgot password?
                </button>
              )}

              {(error || initialError) && (
                <p className="modal-error">{error || initialError}</p>
              )}
              {message && (
                <p className="auth-message" role="status">
                  {message}
                </p>
              )}

              <button
                type="submit"
                className="submit-button auth-submit-btn"
                disabled={submitting}
              >
                <span>
                  {submitting
                    ? "Please wait..."
                    : currentMode === "login"
                    ? "Log in to Zyledger"
                    : currentMode === "signup"
                    ? "Create Zyledger account"
                    : currentMode === "forgot"
                    ? "Send recovery link"
                    : "Update password"}
                </span>
                <ArrowRight size={17} />
              </button>
            </form>

            <p className="auth-footnote">
              {currentMode === "login" ? (
                <>
                  New to Zyledger?{" "}
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => switchMode("signup")}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => switchMode("login")}
                  >
                    Back to log in
                  </button>
                </>
              )}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
