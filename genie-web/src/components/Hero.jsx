import { Leaf, Send, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { prompts } from '../utils/food'

export function Hero({ ask }) {
  const [input, setInput] = useState('')
  function submit(e) {
    e.preventDefault()
    if (input.trim()) { ask(input.trim()); setInput('') }
  }
  return <section className="hero-panel">
    <div className="hero-copy">
      <div className="eyebrow"><Sparkles size={15}/> WELCOME TO TWIGGY GENIE</div>
      <h1>Good food starts with a little <em>conversation.</em></h1>
      <p>Discover restaurants, explore menus, and tell Genie what you’re craving. Your food preferences help guide the suggestions.</p>
      <form className="prompt-form" onSubmit={submit}>
        <Sparkles className="prompt-spark" size={20}/>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask Genie about your cravings..." aria-label="Ask Genie about your cravings"/>
        <button className="primary" disabled={!input.trim()} type="submit">Ask Genie <Send size={16}/></button>
      </form>
      <div className="suggestions" aria-label="Suggested prompts">
        {prompts.slice(0, 3).map(p => <button key={p} onClick={() => ask(p)}>{p.replace(/\.$/, '')}</button>)}
      </div>
    </div>
    <div className="hero-art" aria-hidden="true">
      <div className="hero-rings"/>
      <div className="hero-photo"><img src="/food/hero.jpg" alt="" fetchPriority="high"/></div>
      <div className="hero-note"><span><Leaf size={21}/></span><div><strong>Made for your taste</strong><small>Personalized picks</small></div></div>
      <div className="art-spark"><Sparkles size={24}/></div>
    </div>
    <div className="hero-foot"><span><SlidersHorizontal size={15}/> Your preferences, your way</span><span><Sparkles size={15}/> Personalized discovery</span></div>
  </section>
}
