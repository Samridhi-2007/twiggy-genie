import { ArrowLeft, Leaf, Minus, Plus, Star } from 'lucide-react'
import { useState } from 'react'
import { money } from '../services/api'
import { foodImage, label } from '../utils/food'
import { Loading, Notice } from './Shared'

function DishCard({ dish, cuisine, add, busy }) {
  const [quantity, setQuantity] = useState(1)
  return <article className="dish-card">
    <img src={foodImage(dish.name + ' ' + cuisine)} alt="" loading="lazy"/>
    <div className="dish-body">
      <div className="dish-tags">{dish.veg_type && <span><Leaf size={13}/> {label(dish.veg_type)}</span>}
        {dish.jain_friendly && <span>Jain friendly</span>}</div>
      <h3>{dish.name}</h3>
      {dish.description && <p className="muted">{dish.description}</p>}
      {dish.prep_minutes != null && <p className="muted">Prep time: {dish.prep_minutes} min</p>}
      {dish.rating != null && <span className="rating"><Star size={13} fill="currentColor"/> {dish.rating}</span>}
      <p className="muted">Allergens: {Array.isArray(dish.allergens)
        ? (dish.allergens.length ? dish.allergens.map(label).join(', ') : 'None listed')
        : 'Information unavailable'}</p>
      <div className="dish-bottom"><strong>{money(dish.price)}</strong>
        <div className="stepper"><button aria-label="Decrease quantity" disabled={quantity <= 1 || busy} onClick={() => setQuantity(quantity - 1)}><Minus size={15}/></button>
          <span>{quantity}</span><button aria-label="Increase quantity" disabled={quantity >= 20 || busy} onClick={() => setQuantity(quantity + 1)}><Plus size={15}/></button></div>
      </div>
      <button className="primary full" disabled={busy} onClick={() => add(dish.id, quantity)}>Add to cart <Plus size={16}/></button>
    </div>
  </article>
}

export function MenuView({ restaurant, dishes, loading, error, back, add, busy }) {
  const [category, setCategory] = useState('All dishes')
  const categories = [...new Set(dishes.map(d => d.veg_type).filter(Boolean))]
  const visible = category === 'All dishes' ? dishes : dishes.filter(d => d.veg_type === category)
  if (loading) return <Loading text="Loading menu…"/>
  if (error) return <Notice>{error}</Notice>
  if (!restaurant) return <Notice>Restaurant details are unavailable. Return to discovery to select a restaurant.</Notice>
  return <section className="section">
    <button className="back-link" onClick={back}><ArrowLeft size={17}/> Back to restaurants</button>
    <div className="menu-banner" style={{ backgroundImage: `linear-gradient(90deg, rgba(19,48,34,.94), rgba(19,48,34,.35)), url(${foodImage(restaurant.cuisine)})` }}>
      <div className="kicker">RESTAURANT MENU</div><h1>{restaurant.name}</h1>
      <p>{restaurant.cuisine} · {restaurant.city}{restaurant.rating != null ? ` · ★ ${restaurant.rating}` : ''}</p>
      {restaurant.description && <p>{restaurant.description}</p>}
    </div>
    <div className="section-heading"><div><div className="kicker">THE MENU</div><h2>What’s cooking</h2></div></div>
    <div className="suggestions menu-categories">{['All dishes', ...categories].map(c => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{label(c)}</button>)}</div>
    {visible.length ? <div className="dish-grid">{visible.map(d => <DishCard key={d.id} dish={d} cuisine={restaurant.cuisine} add={add} busy={busy}/>)}</div> : <div className="state-box">This menu has no dishes yet.</div>}
  </section>
}
