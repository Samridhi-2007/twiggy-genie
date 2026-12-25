import { ArrowRight, MapPin, Search, Star, UtensilsCrossed } from 'lucide-react'
import { cities, cuisineTiles, foodImage } from '../utils/food'
import { Loading, Notice } from './Shared'

export function CuisineBrowse({ select, explore }) {
  return <section className="section cuisine-section">
    <div className="section-heading"><div><div className="kicker">THE FOOD EDIT</div><h2>Explore by cuisine</h2><p>Find a favorite, or discover something new.</p></div>
      <button className="outline-button desktop-action" onClick={explore}>All restaurants <ArrowRight size={17}/></button>
    </div>
    <div className="cuisine-grid">
      {cuisineTiles.map(tile => <button className="cuisine-tile" key={tile.name} onClick={() => select(tile.name)}>
        <img src={`/food/${tile.image}.jpg`} alt="" loading="lazy"/>
        <span className="tile-copy"><small>{tile.caption}</small><strong>{tile.name}</strong></span>
        <span className="tile-arrow"><ArrowRight size={17}/></span>
      </button>)}
    </div>
    <button className="outline-button mobile-action" onClick={explore}>All restaurants <ArrowRight size={17}/></button>
  </section>
}

export function RestaurantCard({ restaurant: r, open }) {
  return <button className="restaurant-card" onClick={() => open(r.id)}>
    <div className="restaurant-image"><img src={foodImage(r.cuisine)} alt="" loading="lazy"/>
      {typeof r.is_open === 'boolean' && <span className={`status-pill ${r.is_open ? '' : 'closed'}`}>{r.is_open ? 'Open now' : 'Closed'}</span>}
    </div>
    <div className="restaurant-info"><div className="card-title"><h3>{r.name}</h3>{r.rating != null && <span className="rating"><Star size={14} fill="currentColor"/> {r.rating}</span>}</div>
      <p>{r.cuisine || 'Cuisine'} · <MapPin size={14}/> {r.city}</p>
      <span className="card-link">View menu <ArrowRight size={15}/></span>
    </div>
  </button>
}

export function Discovery({ city, setCity, search, setSearch, cuisine, setCuisine, veg, setVeg, cuisines, restaurants, loading, error, open, retry, openProfile }) {
  return <section className="section discovery-section">
    <div className="section-heading"><div><div className="kicker">RESTAURANT DISCOVERY</div><h2>Find your next meal</h2><p>Explore menus from restaurants in your city.</p></div></div>
    <div className="filters">
      <label className="search-field"><Search size={19}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search restaurants or cuisines" aria-label="Search restaurants"/></label>
      <label className="select-field"><MapPin size={18}/><select value={city} onChange={e => setCity(e.target.value)} aria-label="City">{cities.map(c => <option key={c}>{c}</option>)}</select></label>
      <label className="select-field"><UtensilsCrossed size={17}/><select value={cuisine} onChange={e => setCuisine(e.target.value)} aria-label="Cuisine"><option value="">All cuisines</option>{cuisines.map(c => <option key={c}>{c}</option>)}</select></label>
      <label className="check-field"><input type="checkbox" checked={veg} onChange={e => setVeg(e.target.checked)}/> Vegetarian options</label>
    </div>
    {loading ? <Loading text="Finding restaurants…"/> : error ? <Notice action="Try again" onAction={retry}>{error} <button className="inline-link" onClick={openProfile}>Profile</button></Notice>
      : !restaurants.length ? <div className="state-box">No restaurants match these filters. Try another city or cuisine.</div>
      : <div className="restaurant-grid">{restaurants.map(r => <RestaurantCard key={r.id} restaurant={r} open={open}/>)}</div>}
  </section>
}
