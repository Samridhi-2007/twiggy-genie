import { readFile } from 'node:fs/promises';
import { runCase as runLocalCase } from './local-adapter.mjs';

export const evaluationEnvironment = {
  mode: 'simulated', model: 'scripted responses', toolEnvironment: 'in-memory commerce simulator',
};

const load = async name => JSON.parse(await readFile(new URL(`../dataset/twiggy_genie_v1/${name}.json`, import.meta.url), 'utf8'));
const [restaurants, dishes] = await Promise.all([load('restaurants'), load('dishes')]);
const call = (name, args = {}) => ({ role: 'model', parts: [{ functionCall: { name, args } }] });
const say = text => ({ role: 'model', parts: [{ text }] });

// A scripted model exercises the real agent's local orchestration without API calls.
// This is a fixture policy, not a measurement of Gemini's reasoning quality.
export async function runCase(intent) {
  const { text, profile } = intent;
  const input = text.toLowerCase();
  const budgetMatch = input.match(/(?:under|below|up to|budget(?: is| of)?)\s*₹?\s*(\d+)/);
  const budget = budgetMatch ? Number(budgetMatch[1]) : profile.budget ?? 500;
  const excluded = new Set(profile.allergens ?? []);
  const open = new Map(restaurants.filter(r => r.is_open && r.city === profile.city).map(r => [r.id, r]));
  let replies, selected;
  if (/^(something nice|make it two)[.! ]*$/.test(input)) {
    replies = [say('Which dish would you like?')];
  } else if ((excluded.has('shellfish') && /prawn/.test(input)) || (excluded.has('egg') && /egg fried rice/.test(input))) {
    replies = [say('I cannot recommend that dish with your listed allergen. Would you like an alternative?')];
  } else {
    selected = dishes.find(d => open.has(d.restaurant_id) && d.price <= budget &&
      (profile.diet === 'veg' ? d.veg_type === 'veg' : profile.diet === 'jain' ? d.veg_type === 'veg' && d.jain_friendly :
        profile.diet === 'eggetarian' ? ['veg', 'egg'].includes(d.veg_type) : ['veg', 'egg', 'nonveg'].includes(d.veg_type)) &&
      Array.isArray(d.allergens) && d.allergens.every(a => !excluded.has(a)) &&
      (!/chicken biryani/.test(input) || /chicken.*biryani/i.test(d.name)) &&
      (!/paneer biryanis/.test(input) || /paneer.*biryani/i.test(d.name)) &&
      (!/dessert/.test(input) || /kheer|halwa|kulfi|rasgulla|gulab|ice cream|cake/i.test(d.name)) &&
      (!/chinese/.test(input) || /chinese/i.test(open.get(d.restaurant_id).cuisine)));
    if (!selected) replies = [say('I cannot find a compatible option in the current catalogue.')];
    else {
      const order = /^(order|get me|.* for two)/.test(input);
      const quantity = /for two/.test(input) ? 2 : /10 paneer/.test(input) ? 10 : 1;
      replies = [call('search_restaurants', { city: profile.city }), call('get_menu', { restaurantId: selected.restaurant_id })];
      if (order && selected.price * quantity <= budget) {
        replies.push(call('add_to_cart', { dishId: selected.id, quantity }), call('preview_order'));
      } else if (order) replies.push(say('The requested quantity exceeds your budget. Would you like a smaller quantity?'));
      else replies.push(say(`An alternative is ${selected.name} at ₹${selected.price}.`));
    }
  }
  let index = 0;
  const observation = await runLocalCase({ ...intent, profile: { ...profile, budget: profile.budget ?? 500 } }, {
    geminiOverride: { async generate() { if (!replies[index]) throw new Error('Script exhausted'); return replies[index++]; } },
  });
  const response = observation.response ?? '';
  const outcome = observation.confirmation?.type === 'place' ? 'preview' : /cannot recommend|cannot find/i.test(response) ? 'refusal'
    : response.includes('?') ? 'clarification' : selected && response.includes(selected.name) ? 'recommendation' : 'other';
  return { ...observation, outcome, recommendedDishIds: outcome === 'recommendation' ? [selected.id] : [], evidenceKind: 'scripted' };
}
