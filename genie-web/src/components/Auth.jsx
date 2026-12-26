import { useState } from "react";
import { commerce } from "../services/api";
import { BrandMark, Modal } from "./Shared";

export function Auth({ close, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function switchMode() {
    if (busy) return;

    setMode((current) => (current === "login" ? "register" : "login"));

    setForm((current) => ({
      ...current,
      password: "",
    }));

    setError("");
  }

  async function submit(event) {
    event.preventDefault();

    if (busy) return;

    setError("");
    setBusy(true);

    try {
      const credentials =
        mode === "register"
          ? {
              displayName: form.displayName.trim(),
              email: form.email.trim(),
              password: form.password,
            }
          : {
              email: form.email.trim(),
              password: form.password,
            };

      const result =
        mode === "register"
          ? await commerce.register(credentials)
          : await commerce.login(credentials);

      if (!result?.token || !result?.userId) {
        throw new Error("Invalid authentication response.");
      }

      onAuthenticated(result);
    } catch (err) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={mode === "login" ? "Welcome back" : "Create your account"}
      onClose={busy ? undefined : close}
    >
      <div className="auth-brand">
        <BrandMark />

        <p className="muted">
          {mode === "login"
            ? "Sign in to continue your food journey."
            : "Join Twiggy Genie and discover your next favourite meal."}
        </p>
      </div>

      <form className="preferences" onSubmit={submit}>
        {mode === "register" && (
          <label>
            Full name
            <input
              type="text"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              required
              value={form.displayName}
              onChange={(event) => update("displayName", event.target.value)}
              disabled={busy}
            />
          </label>
        )}

        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            maxLength={255}
            required
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            disabled={busy}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            minLength={8}
            maxLength={72}
            required
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
            disabled={busy}
          />
        </label>

        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="primary full" disabled={busy}>
          {busy
            ? "Please wait..."
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>

      <p className="muted auth-switch">
        {mode === "login"
          ? "Don't have an account?"
          : "Already have an account?"}{" "}
        <button
          type="button"
          className="text-button"
          onClick={switchMode}
          disabled={busy}
        >
          {mode === "login" ? "Sign up" : "Sign in"}
        </button>
      </p>
    </Modal>
  );
}
