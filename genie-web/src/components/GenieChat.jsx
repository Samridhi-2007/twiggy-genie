import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Send, Sparkles } from 'lucide-react'
import { prompts } from '../utils/food'
import { money } from '../services/api'
import { GenieIcon, Notice } from './Shared'

export function GenieChat({ messages, send, clear, busy, error, retry, openMenu }) {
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
          </div>)}</div>
      </div>)}
      {busy && <div className="message assistant"><GenieIcon/><div className="typing">Genie is thinking<span>…</span></div></div>}
      {error && <Notice action="Retry" onAction={retry}>{error}</Notice>}
    </div>
    {!messages.length && <div className="suggestions chat-suggestions">{prompts.map(p => <button key={p} onClick={() => send(p)}><Sparkles size={14}/> {p}</button>)}</div>}
    <form className="prompt-form" onSubmit={e => { e.preventDefault(); if (input.trim()) { send(input.trim()); setInput('') } }}>
      <input value={input} onChange={e => setInput(e.target.value)} placeholder="Message Genie…" aria-label="Message Genie" disabled={busy}/>
      <button className="primary" disabled={busy || !input.trim()}>Send <Send size={16}/></button>
    </form>
  </section>
}
