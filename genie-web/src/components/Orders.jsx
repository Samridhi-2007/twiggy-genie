import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import { money } from '../services/api'
import { label } from '../utils/food'
import { Notice } from './Shared'

const stages = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']

export function Orders({ orders, track, cancel, busy, error, hasSession, openProfile }) {
  const [id, setId] = useState('')
  return <section className="section">
    <div className="section-heading"><div><div className="kicker">YOUR ACTIVITY</div><h1>My orders</h1><p>Track an order or revisit orders placed in this session.</p></div></div>
    {!hasSession && <Notice action="Start session" onAction={openProfile}>Start a session to track orders.</Notice>}
    <form className="track-form" onSubmit={e => { e.preventDefault(); if (/^\d+$/.test(id)) { track(id); setId('') } }}>
      <label className="search-field"><Search size={18}/><input value={id} onChange={e => setId(e.target.value)} inputMode="numeric" pattern="[0-9]+" placeholder="Enter order ID" aria-label="Order ID" required/></label>
      <button className="primary" disabled={!hasSession || busy}>Track order</button>
    </form>
    {error && <Notice>{error}</Notice>}
    {!orders.length && <div className="state-box">No orders to show yet. Place an order or enter an order ID above.</div>}
    <div className="order-list">{orders.map(order => {
      const index = stages.indexOf(order.status)
      return <article className="order-card" key={order.orderId}>
        <div className="card-title"><div><div className="kicker">ORDER #{order.orderId}</div><h3>{order.restaurantName || 'Restaurant order'}</h3></div><span className="status-pill">{label(order.status)}</span></div>
        <p>{money(order.totalAmount)} · {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : 'Date unavailable'}</p>
        {order.status !== 'CANCELLED' && <div className="timeline">{stages.map((stage, i) => <div className={i <= index ? 'stage done' : 'stage'} key={stage}><span>{i <= index ? <Check size={14}/> : i + 1}</span><small>{label(stage)}</small></div>)}</div>}
        <div className="order-actions"><button className="outline-button" disabled={busy} onClick={() => track(order.orderId)}>Refresh tracking</button>
          {order.status === 'PLACED' && <button className="text-button danger" disabled={busy} onClick={() => cancel(order.orderId)}>Cancel order</button>}</div>
      </article>
    })}</div>
  </section>
}
