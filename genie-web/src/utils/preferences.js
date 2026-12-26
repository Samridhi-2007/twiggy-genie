import { allergens, cities } from './food.js'

const key = 'twiggy-genie.preferences.v1'
export const diets = ['Any', 'Vegetarian', 'Jain', 'Eggetarian', 'Non-vegetarian']

export const defaultPreferences = { city: 'Bengaluru', diet: 'Any', budget: 500, allergens: [] }

export function normalizePreferences(value) {
  const input = value && typeof value === 'object' ? value : {}
  const budget = Number(input.budget)
  return {
    city: cities.includes(input.city) ? input.city : defaultPreferences.city,
    diet: diets.includes(input.diet) ? input.diet : defaultPreferences.diet,
    budget: Number.isFinite(budget) && budget > 0 ? budget : defaultPreferences.budget,
    allergens: Array.isArray(input.allergens) ? [...new Set(input.allergens.filter(a => allergens.includes(a)))] : [],
  }
}

export function readPreferences() {
  try {
    return normalizePreferences(JSON.parse(window.localStorage.getItem(key)))
  } catch {
    return normalizePreferences(null)
  }
}

export function writePreferences(preferences) {
  try {
    window.localStorage.setItem(key, JSON.stringify(normalizePreferences(preferences)))
  } catch {
    // Preferences still work for this visit when storage is unavailable.
  }
}
