export const cities = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune']
export const allergens = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish']
export const prompts = [
  'Find vegetarian food under ₹300.',
  'I want something spicy.',
  'Suggest a high-protein dinner.',
  'Find restaurants near me.',
]
export const cuisineTiles = [
  { name: 'South Indian', image: 'thali', caption: 'Comfort classics' },
  { name: 'Chinese', image: 'noodles', caption: 'Wok favorites' },
  { name: 'Italian', image: 'pizza', caption: 'Pizza & more' },
  { name: 'American', image: 'burger', caption: 'Burgers & bites' },
]
export const foodImage = (cuisine = '') => {
  const text = String(cuisine).toLowerCase()
  if (/pizza|italian/.test(text)) return '/food/pizza.jpg'
  if (/chinese|noodle|asian|thai/.test(text)) return '/food/noodles.jpg'
  if (/american|burger|fast food/.test(text)) return '/food/burger.jpg'
  if (/salad|healthy|vegan/.test(text)) return '/food/salad.jpg'
  return '/food/thali.jpg'
}
export const label = (text) => {
  if (text === 'veg') return 'Vegetarian'
  if (text === 'nonveg') return 'Non-vegetarian'
  return String(text || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
}
