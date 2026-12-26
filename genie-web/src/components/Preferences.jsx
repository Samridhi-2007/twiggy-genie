import { useState } from "react";
import { allergens, cities, label } from "../utils/food";
import { diets } from "../utils/preferences";
import { Modal } from "./Shared";

export function Preferences({
  initial,
  hasSession,
  customer,
  save,
  logout,
  close,
  busy,
  error,
}) {
  const [form, setForm] = useState(initial);

  function toggle(value) {
    setForm((current) => ({
      ...current,
      allergens: current.allergens.includes(value)
        ? current.allergens.filter((a) => a !== value)
        : [...current.allergens, value],
    }));
  }

  return (
    <Modal title="Your profile & preferences" onClose={close}>
      {customer && (
        <section className="account-section">
          <h3>Account details</h3>
          <p>
            <strong>{customer.displayName || "Twiggy customer"}</strong>
          </p>
          <p className="muted">{customer.email}</p>

          <button
            type="button"
            className="outline-button full"
            onClick={logout}
            disabled={busy}
          >
            Sign out
          </button>
        </section>
      )}

      <p className="muted">
        Personalize your food discovery and Genie conversations.
      </p>

      <form
        className="preferences"
        onSubmit={(event) => {
          event.preventDefault();
          save(form);
        }}
      >
        <label>
          City
          <select
            value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })}
          >
            {cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
        </label>

        <label>
          Diet
          <select
            value={form.diet}
            onChange={(event) => setForm({ ...form, diet: event.target.value })}
          >
            {diets.map((diet) => (
              <option key={diet}>{diet}</option>
            ))}
          </select>
        </label>

        <label>
          Budget in ₹
          <input
            type="number"
            min="1"
            required
            value={form.budget}
            onChange={(event) =>
              setForm({ ...form, budget: event.target.value })
            }
          />
        </label>

        <fieldset>
          <legend>Allergens to avoid</legend>
          <div className="allergen-options">
            {allergens.map((allergen) => (
              <label key={allergen}>
                <input
                  type="checkbox"
                  checked={form.allergens.includes(allergen)}
                  onChange={() => toggle(allergen)}
                />
                {label(allergen)}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}

        <button className="primary full" disabled={busy}>
          {busy
            ? "Saving..."
            : hasSession
              ? "Save preferences"
              : "Start evaluation session"}
        </button>

        {!hasSession && (
          <small className="muted">
            Creates a session through the Commerce API evaluation endpoint.
          </small>
        )}
      </form>
    </Modal>
  );
}
