import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Send, Sparkles } from 'lucide-react'
import { prompts } from '../utils/food'
import { money } from '../services/api'
import { GenieIcon, Notice } from './Shared'

export function ChatAction({ message, confirm, busy }) {
  const { preview, cart, confirmation, result, cartEdit } = message
  return <>
    {preview && <div className="recommendation">
      <strong>Order preview</strong>
      {Array.isArray(cart) && cart.map((item, i) => <p key={item.dishId || i}>
        {item.name || item.dishId} × {item.quantity}
      </p>)}
      <p>Total: {money(preview.totalAmount)}</p>
      {preview.expiresAt && <p>Expires: {preview.expiresAt}</p>}
    </div>}
    {confirmation && <button className="primary" disabled={busy} onClick={() => confirm(confirmation)}>
      {confirmation.type === 'place' ? 'Confirm and place order' : `Confirm cancellation of order #${confirmation.orderId}`}
    </button>}
    {cartEdit && <div className="recommendation">
      <p>{cartEdit.quantity === 0 ? `Remove ${cartEdit.dishName}` :
        cartEdit.replacementName ? `Replace ${cartEdit.dishName} with ${cartEdit.quantity} × ${cartEdit.replacementName}` :
          `Set ${cartEdit.dishName} quantity to ${cartEdit.quantity}`}</p>
      <button className="primary" disabled={busy} onClick={() => confirm({ type: 'edit', cartEdit })}>Confirm cart change</button>
    </div>}
    {result && <div className="recommendation">
      {result.id != null && <p>Order #{result.id}</p>}
      {result.orderId != null && <p>Order #{result.orderId}</p>}
      {result.status && <p>Status: {result.status}</p>}
      {result.totalAmount != null && <p>Total: {money(result.totalAmount)}</p>}
    </div>}
  </>
}

export function GenieChat({ messages, send, clear, busy, error, retry, openMenu, progress, confirm, available = true, sessionLoading = false, sessionError = '', retrySession }) {
  const [input, setInput] = useState('')
  const history = useRef(null)
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [messages, busy, error])
  return <section className="chat-page">
    <div className="chat-header"><GenieIcon size={24}/><div><div className="kicker">YOUR FOOD ASSISTANT</div><h1>AI Genie</h1></div>
      <button className="outline-button" onClick={clear} disabled={busy}><RotateCcw size={16}/> Clear</button></div>
    <div className="chat-history" ref={history} aria-live="polite">
      <div className="message assistant"><GenieIcon/><div><strong>Genie</strong><p>Hi, I’m Genie. Tell me what you’re craving, and I’ll help you explore your options.</p></div></div>
      {messages.map((m, i) => <div className={`message ${m.role}`} key={i}>
        {m.role === 'assistant' && <GenieIcon/>}<div><strong>{m.role === 'user' ? 'You' : 'Genie'}</strong><p>{m.content}</p>
          {Array.isArray(m.recommendations) && m.recommendations.map((r, j) => <div className="recommendation" key={r.dishId || r.restaurantId || j}>
            <strong>{r.name}</strong>{r.description && <p>{r.description}</p>}
            {r.price != null && <p>{money(r.price)}</p>}
            {r.restaurantId && <button className="text-button" onClick={() => openMenu(r.restaurantId)}>View menu</button>}
          </div>)}
          <ChatAction message={m} confirm={confirm} busy={busy}/>
        </div>
      </div>)}
      {busy && <div className="message assistant"><GenieIcon/><div className="typing">{progress ? `Running ${progress}` : 'Genie is thinking'}<span>…</span></div></div>}
      {!available && <Notice action={!sessionLoading ? 'Retry connection' : undefined} onAction={retrySession}>
        {sessionLoading ? 'Connecting to your food session…' : sessionError || 'Start a food session to chat with Genie.'}
      </Notice>}
      {error && <Notice action={messages.at(-1)?.role === 'user' ? 'Retry' : undefined} onAction={retry}>{error}</Notice>}
    </div>
    {!messages.length && <div className="suggestions chat-suggestions">{prompts.map(p => <button key={p} disabled={!available || busy} onClick={() => send(p)}><Sparkles size={14}/> {p}</button>)}</div>}
    <form className="prompt-form" onSubmit={e => { e.preventDefault(); if (input.trim()) { send(input.trim()); setInput('') } }}>
      <input value={input} onChange={e => setInput(e.target.value)} placeholder="Message Genie…" aria-label="Message Genie" disabled={busy || !available}/>
      <button className="primary" disabled={!available || busy || !input.trim()}>Send <Send size={16}/></button>
    </form>
  </section>
}
