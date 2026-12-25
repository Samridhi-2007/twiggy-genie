import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { money } from '../services/api'
import { Loading, Modal, Notice } from './Shared'

export function CartDrawer({ items, names, loading, error, busy, close, change, clear, preview, openProfile, hasSession }) {
  const total = items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0)
  return <Modal title="Your cart" onClose={close} drawer>
    {!hasSession ? <div className="state-box"><ShoppingBag/><p>Start a session to view your cart.</p><button className="primary" onClick={openProfile}>Start session</button></div>
      : loading ? <Loading text="Loading cart…"/> : error ? <Notice>{error}</Notice>
      : !items.length ? <div className="state-box"><ShoppingBag size={32}/><h3>Your cart is empty</h3><p>Explore a menu and add something delicious.</p></div>
      : <>
        <div className="cart-lines">{items.map(i => <div className="cart-line" key={i.dishId}>
          <div><h3>{names[i.dishId] || i.dishId}</h3><p>{money(i.unitPrice)} each</p><small>Restaurant {i.restaurantId}</small></div>
          <div className="stepper"><button disabled={busy} onClick={() => change(i.dishId, i.quantity - 1)} aria-label="Decrease quantity"><Minus size={15}/></button><span>{i.quantity}</span><button disabled={busy || i.quantity >= 20} onClick={() => change(i.dishId, i.quantity + 1)} aria-label="Increase quantity"><Plus size={15}/></button></div>
          <button className="icon-button" disabled={busy} onClick={() => change(i.dishId, 0)} aria-label="Remove item"><Trash2 size={17}/></button>
        </div>)}</div>
        <div className="cart-total"><span>Subtotal</span><strong>{money(total)}</strong></div>
        <div className="cart-total"><span>Total</span><strong>{money(total)}</strong></div>
        <button className="primary full" disabled={busy} onClick={preview}>Preview checkout</button>
        <button className="text-button centered" disabled={busy} onClick={clear}>Clear cart</button>
      </>}
  </Modal>
}
