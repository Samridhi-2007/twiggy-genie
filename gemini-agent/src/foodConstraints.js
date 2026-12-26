const allergenNames = {
  dairy: ['dairy', 'milk'], gluten: ['gluten'], soy: ['soy', 'soya'],
  peanut: ['peanut', 'peanuts', 'groundnut', 'groundnuts'],
  tree_nut: ['tree nut', 'tree nuts', 'tree_nut'], egg: ['egg', 'eggs'], shellfish: ['shellfish'],
};
const normalize = value => String(value ?? '').trim().toLowerCase().replaceAll('-', '_').replaceAll(' ', '_');

export function updateFoodConstraints(previous, preferences, text) {
  const diets = new Set(previous?.diets ?? []);
  const allergens = new Set(previous?.allergens ?? []);
  for (const value of Array.isArray(preferences?.allergens) ? preferences.allergens : []) {
    const normalized = normalize(value);
    const name = Object.keys(allergenNames).find(key => key === normalized || allergenNames[key].some(alias => normalize(alias) === normalized));
    if (normalized) allergens.add(name ?? normalized);
  }
  const diet = normalize(preferences?.diet);
  if (['veg', 'vegetarian', 'jain', 'eggetarian'].includes(diet)) diets.add(diet);
  const message = text.toLowerCase();
  if (/\bjain\b/.test(message)) diets.add('jain');
  else if (/\b(vegetarian|veg)\b/.test(message) && !/\bnon[ -]?(vegetarian|veg)\b/.test(message)) diets.add('veg');
  if (/\beggetarian\b/.test(message)) diets.add('eggetarian');
  for (const [name, aliases] of Object.entries(allergenNames)) {
    const mentioned = aliases.some(alias => new RegExp(`\\b(?:no|without|avoid|avoiding|allergic to|allergy to)\\s+${alias}\\b`, 'i').test(message));
    if (mentioned) allergens.add(name);
  }
  const price = message.match(/\b(?:under|below|less than|up to|budget(?: of| is)?)\s*₹?\s*(\d+(?:\.\d{1,2})?)(?![\d.])/);
  const requestedBudget = price && Number(price[1]) > 0 && Number(price[1]) <= 99999999.99
    ? Number(price[1]) : previous?.requestedBudget ?? null;
  const defaultBudget = Number(preferences?.budget ?? previous?.defaultBudget);
  return { diets: [...diets], allergens: [...allergens], requestedBudget,
    defaultBudget: Number.isFinite(defaultBudget) && defaultBudget > 0 ? defaultBudget : null,
    maxTotal: requestedBudget ?? (Number.isFinite(defaultBudget) && defaultBudget > 0 ? defaultBudget : null) };
}

export function dishFits(dish, constraints) {
  const type = normalize(dish?.veg_type ?? dish?.vegType);
  const jain = dish?.jain_friendly ?? dish?.jainFriendly;
  for (const diet of constraints.diets) {
    if (['veg', 'vegetarian'].includes(diet) && type !== 'veg') return false;
    if (diet === 'jain' && (type !== 'veg' || jain !== true)) return false;
    if (diet === 'eggetarian' && !['veg', 'egg'].includes(type)) return false;
  }
  if (!constraints.allergens.length) return true;
  if (constraints.allergens.some(name => !Object.hasOwn(allergenNames, name))) return false;
  if (!Array.isArray(dish?.allergens)) return false;
  const canonical = value => Object.keys(allergenNames).find(key => key === normalize(value) ||
    allergenNames[key].some(alias => normalize(alias) === normalize(value)));
  return dish.allergens.every(value => canonical(value) && !constraints.allergens.includes(canonical(value)));
}

export function cartTotal(cart, dish = { price: 0 }, quantity = 0) {
  if (!Array.isArray(cart) || dish?.price == null || !Number.isInteger(quantity) || quantity < 0) return null;
  const price = Number(dish.price);
  if (!Number.isFinite(price) || price < 0) return null;
  let total = price * quantity;
  for (const line of cart) {
    const raw = line?.unitPrice ?? line?.unit_price;
    const unit = Number(raw);
    if (raw == null || !Number.isFinite(unit) || unit < 0 || !Number.isInteger(line.quantity) || line.quantity < 1) return null;
    total += unit * line.quantity;
  }
  return Number.isFinite(total) ? Math.round(total * 100) / 100 : null;
}

export function cartWithinLimit(cart, dish, quantity, maxTotal) {
  if (maxTotal == null) return true;
  const total = cartTotal(cart, dish, quantity);
  return total !== null && total <= maxTotal;
}

export function budgetRejection(cart, dish, quantity, limit) {
  const total = cartTotal(cart, dish, quantity);
  return total === null ? 'Could not verify the cart total. Refresh the cart.' :
    `Cart total ₹${total} exceeds budget ₹${limit}. Choose a lower-priced compatible dish or ask for a higher budget.`;
}
