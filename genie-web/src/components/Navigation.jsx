import { Menu, ShoppingBag, Sparkles, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { BrandMark } from './Shared'

export function Navigation({ page, navigate, count, openCart, openProfile, hasSession }) {
  const [expanded, setExpanded] = useState(false)
  const links = [['home', 'Home'], ['explore', 'Explore Restaurants'], ['orders', 'My Orders'], ['genie', 'AI Genie']]
  const go = (route) => { setExpanded(false); navigate(route) }
  return <header className="site-header">
    <div className="nav-wrap">
      <button className="brand" onClick={() => go('home')} aria-label="Twiggy Genie home">
        <BrandMark/><span>Twiggy <i>Genie</i></span>
      </button>
      <nav className={expanded ? 'nav-links expanded' : 'nav-links'} aria-label="Main navigation">
        {links.map(([route, title]) => <button key={route} className={page === route ? 'nav-link active' : 'nav-link'} onClick={() => go(route)}>
          {route === 'genie' && <Sparkles size={15}/>}{title}
        </button>)}
      </nav>
      <div className="nav-actions">
        <button className="cart-nav" onClick={openCart} aria-label={`Open cart, ${count} items`}><ShoppingBag size={19}/><span>Cart</span><b>{count}</b></button>
        <button className="profile-nav" onClick={openProfile} aria-label="Profile and preferences"><UserRound size={19}/>{hasSession && <span className="online-dot"/>}</button>
        <button className="mobile-toggle" onClick={() => setExpanded(!expanded)} aria-label="Toggle navigation" aria-expanded={expanded}>{expanded ? <X size={22}/> : <Menu size={22}/>}</button>
      </div>
    </div>
  </header>
}
