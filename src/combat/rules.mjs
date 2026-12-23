// Pure combat rules shared by the browser runtime and regression tests.
export function calculateDamage(atk, def, randomInt) {
  const base = Math.max(1, atk - Math.floor(def * 0.7));
  return Math.max(1, base + randomInt(-2, 2));
}
export function initiativeScore(u) {
  return (u.temp.quickdraw ? 1000 : 0) + u.stats.spd + (u.temp.spdBuff || 0);
}
export function compareInitiative(a, b) {
  return initiativeScore(b) - initiativeScore(a) || (a.id > b.id ? 1 : a.id < b.id ? -1 : 0);
}
export function nextInitiative(units, actor) {
  // Keep the defeated actor in the ordering as an anchor; never select a defeated unit.
  const order = units.filter(u => !u.dead || u.id === actor.id).sort(compareInitiative);
  const index = order.findIndex(u => u.id === actor.id);
  if (index < 0) throw new Error('Acting unit missing from initiative');
  for (let step = 1; step <= order.length; step++) {
    const i = (index + step) % order.length;
    if (!order[i].dead) return { actor: order[i], wrapped: index + step >= order.length };
  }
  return { actor: null, wrapped: false };
}
