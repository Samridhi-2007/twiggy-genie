import { useState } from 'react'
import { allergens, cities, label } from '../utils/food'
import { Modal } from './Shared'

export function Preferences({ initial, hasSession, save, close, busy, error }) {
  const [form, setForm] = useState(initial)
  function toggle(value) {
    setForm(f => ({ ...f, allergens: f.allergens.includes(value) ? f.allergens.filter(a => a !== value) : [...f.allergens, value] }))
  }
  return <Modal title="Your preferences" onClose={close}>
    <p className="muted">Personalize your food discovery and Genie conversations.</p>
    <form className="preferences" onSubmit={e => { e.preventDefault(); save(form) }}>
      <label>City<select value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}>{cities.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Diet<select value={form.diet} onChange={e => setForm({ ...form, diet: e.target.value })}><option>Vegetarian</option><option>Non-vegetarian</option><option>Any</option></select></label>
      <label>Budget in ₹<input type="number" min="1" required value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })}/></label>
      <fieldset><legend>Allergens to avoid</legend><div className="allergen-options">{allergens.map(a => <label key={a}><input type="checkbox" checked={form.allergens.includes(a)} onChange={() => toggle(a)}/> {label(a)}</label>)}</div></fieldset>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="primary full" disabled={busy}>{busy ? 'Saving…' : hasSession ? 'Save preferences' : 'Start evaluation session'}</button>
      {!hasSession && <small className="muted">Creates a session through the Commerce API evaluation endpoint.</small>}
    </form>
  </Modal>
}
