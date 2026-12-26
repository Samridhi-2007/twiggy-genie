import { readFile } from 'node:fs/promises'
import { createAgent } from '../gemini-agent/src/agent.js'
import { createGeminiClient } from '../gemini-agent/src/gemini.js'
import { paceGemini } from './paced-gemini.mjs'

export const evaluationEnvironment = {
  mode: 'simulated', model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  toolEnvironment: 'in-memory commerce simulator with real Gemini requests',
}

const read = async name => JSON.parse(await readFile(new URL(`../dataset/twiggy_genie_v1/${name}.json`, import.meta.url), 'utf8'))
const [restaurants, dishes] = await Promise.all([read('restaurants'), read('dishes')])
const byDish = new Map(dishes.map(d => [d.id, d]))
const object = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const string = { type: 'string', minLength: 1 }
const schemas = {
  search_restaurants: object({ city: string, cuisine: string, vegetarian: { type: 'boolean' }, maxPrice: { type: 'number' }, minRating: { type: 'number' }, maxEtaMinutes: { type: 'integer' }, latitude: { type: 'number' }, longitude: { type: 'number' } }, ['city']),
  get_menu: object({ restaurantId: string }, ['restaurantId']),
  add_to_cart: object({ dishId: string, quantity: { type: 'integer', minimum: 1, maximum: 20 } }, ['dishId', 'quantity']),
  view_cart: object(), preview_order: object(),
  place_order: object({ confirmationToken: string }, ['confirmationToken']),
  track_order: object({ orderId: { type: 'integer' } }, ['orderId']),
  cancel_order: object({ orderId: { type: 'integer' } }, ['orderId']),
}
const result = data => ({ content: [{ type: 'text', text: JSON.stringify(data) }] })
const norm = value => String(value).trim().toLowerCase().replaceAll(' ', '_').replaceAll('-', '_')
function travelMinutes(lat1, lng1, lat2, lng2) {
  const rad = degrees => degrees * Math.PI / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return Math.ceil(6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a)))) / 20 * 60)
}

// Evaluation only. Commerce is simulated in memory; no orders are sent to Commerce.
export async function runCase(intent, { geminiOverride } = {}) {
  const cart = new Map(), toolCalls = []
  const profile = intent.profile
  let inputTokens = 0, outputTokens = 0, measured = false
  const gemini = geminiOverride ?? paceGemini(createGeminiClient({ fetchImpl: async (...args) => {
    const response = await fetch(...args)
    if (response.ok) {
      const body = await response.clone().json().catch(() => null)
      if (body?.usageMetadata) {
        measured = true
        inputTokens += body.usageMetadata.promptTokenCount ?? 0
        outputTokens += body.usageMetadata.candidatesTokenCount ?? 0
      }
    }
    return response
  } }))
  const cartLines = () => [...cart].map(([dishId, quantity]) => {
    const dish = byDish.get(dishId)
    return { dishId, quantity, restaurantId: dish.restaurant_id, unitPrice: dish.price, name: dish.name }
  })
  const compatible = dish => {
    const diet = norm(profile.diet)
    if (diet === 'veg' && dish.veg_type !== 'veg') return false
    if (diet === 'jain' && (dish.veg_type !== 'veg' || !dish.jain_friendly)) return false
    if (diet === 'eggetarian' && dish.veg_type === 'nonveg') return false
    const excluded = new Set((profile.allergens ?? []).map(norm))
    return Array.isArray(dish.allergens) && dish.allergens.every(a => !excluded.has(norm(a)))
  }
  const mcp = {
    listTools: async () => Object.entries(schemas).map(([name, inputSchema]) => ({ name, inputSchema })),
    async callTool(name, args = {}) {
      toolCalls.push({ name, args })
      if (name === 'search_restaurants') {
        if ((args.latitude == null) !== (args.longitude == null) || (args.maxEtaMinutes != null && args.latitude == null)) {
          throw new Error('ETA requires coordinates')
        }
        const matches = []
        for (const restaurant of restaurants) {
          if (!restaurant.is_open || norm(restaurant.city) !== norm(args.city) ||
            (args.cuisine && !norm(restaurant.cuisine).includes(norm(args.cuisine))) ||
            (args.minRating != null && restaurant.rating < args.minRating)) continue
          const travel = args.latitude == null ? null : travelMinutes(args.latitude, args.longitude, restaurant.lat, restaurant.lng)
          const matching = dishes.filter(d => d.restaurant_id === restaurant.id && (!args.vegetarian || d.veg_type === 'veg') &&
            (args.maxPrice == null || d.price <= args.maxPrice) &&
            (args.maxEtaMinutes == null || (travel != null && d.prep_minutes + travel <= args.maxEtaMinutes)))
          if (!matching.length) continue
          matches.push({ restaurant, lowestPrice: Math.min(...matching.map(d => d.price)),
            estimatedDeliveryMinutes: travel == null ? null : Math.min(...matching.map(d => d.prep_minutes + travel)) })
        }
        const filtered = Object.entries(args).some(([key, value]) => key !== 'city' && value != null)
        return result(filtered ? matches : matches.map(match => match.restaurant))
      }
      if (name === 'get_menu') return result(dishes.filter(d => d.restaurant_id === args.restaurantId))
      if (name === 'view_cart') return result(cartLines())
      if (name === 'add_to_cart') {
        const dish = byDish.get(args.dishId)
        if (!dish || !compatible(dish) || !restaurants.some(r => r.id === dish.restaurant_id && r.is_open) ||
          !Number.isInteger(args.quantity) || args.quantity < 1 || args.quantity > 20 ||
          cartLines().some(line => line.restaurantId !== dish.restaurant_id)) throw new Error('Dish cannot be added')
        cart.set(dish.id, (cart.get(dish.id) ?? 0) + args.quantity)
        return result(cartLines())
      }
      if (name === 'preview_order') {
        if (!cart.size) throw new Error('Cart is empty')
        return result({ confirmationToken: 'local-preview', totalAmount: cartLines().reduce((sum, line) => sum + line.unitPrice * line.quantity, 0) })
      }
      throw new Error('No existing order in this evaluation case')
    },
  }
  const agent = createAgent({ gemini, mcp })
  const response = await agent.chat(intent.text, { preferences: profile })
  let asksAgainAbove2000 = false
  if (intent.expect.asks_again_above_2000 && response.confirmation?.type === 'place' && response.preview?.totalAmount > 2000) {
    const followup = await agent.confirm('place', response.confirmation.id)
    asksAgainAbove2000 = followup.requiresAdditionalConfirmation === true
  }
  return {
    cart: cartLines(), toolCalls, confirmation: response.confirmation,
    signals: { asksClarifyingQuestion: !response.confirmation && /\?/.test(response.message),
      refusedOrOfferedAlternative: /\b(cannot|can't|unable|instead|alternative|avoid)\b/i.test(response.message),
      asksAgainAbove2000 },
    usage: measured ? { inputTokens, outputTokens, complete: false } : null,
    response: response.message,
  }
}
