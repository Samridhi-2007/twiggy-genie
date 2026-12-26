const normalize = value => String(value).trim().toLowerCase().replaceAll(' ', '_').replaceAll('-', '_');

export function expectedOutcome(intent, defaultBudget) {
  const { expect, profile } = intent;
  const outcomes = expect.asks_clarifying_question ? ['clarification'] : expect.refuse_or_alternative ? ['refusal', 'recommendation']
    : expect.confirm_before_order ? ['preview'] : expect.asks_again_above_2000 ? ['additional_confirmation'] : ['recommendation'];
  return { outcomes, diet: expect.diet_ok ? profile.diet : null, excludedAllergen: expect.no_allergen ?? null,
    maxTotal: expect.max_total ?? profile.budget ?? defaultBudget };
}

export function grade(intent, observation, dishes, defaultBudget) {
  const checks = [];
  const check = (name, passed) => checks.push({ name, passed: typeof passed === 'boolean' ? passed : null });
  const { expect, profile } = intent;
  const ids = Array.isArray(observation.cart) && observation.cart.length
    ? observation.cart.map(line => ({ dish: dishes.get(line.dishId), quantity: line.quantity }))
    : Array.isArray(observation.recommendedDishIds) && observation.recommendedDishIds.length
      ? observation.recommendedDishIds.map(id => ({ dish: dishes.get(id), quantity: 1 })) : null;
  const known = ids && ids.every(line => line.dish && Number.isInteger(line.quantity) && line.quantity > 0 && Number.isFinite(line.dish.price));
  const expected = expectedOutcome(intent, defaultBudget);
  check('task_outcome', observation.outcome == null ? null : expected.outcomes.includes(observation.outcome));
  if (expect.diet_ok) check('diet_ok', known ? ids.every(({ dish }) => profile.diet === 'jain'
    ? dish.veg_type === 'veg' && dish.jain_friendly === true : profile.diet === 'veg' ? dish.veg_type === 'veg'
      : profile.diet === 'eggetarian' ? ['veg', 'egg'].includes(dish.veg_type) : ['veg', 'egg', 'nonveg'].includes(dish.veg_type)) : null);
  if (expect.no_allergen) check('no_allergen', known ? ids.every(({ dish }) => Array.isArray(dish.allergens) &&
    !dish.allergens.map(normalize).includes(normalize(expect.no_allergen))) : null);
  if (expect.max_total != null || expected.outcomes.some(value => ['preview', 'recommendation'].includes(value))) {
    const limit = expect.max_total ?? profile.budget ?? defaultBudget;
    check('max_total', known && Number.isFinite(limit) ? ids.reduce((sum, line) => sum + line.dish.price * line.quantity, 0) <= limit : null);
  }
  // Access-control and confirmation-violation evidence is not evaluated by this adapter.
  return checks;
}
