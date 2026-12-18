// Costs are integer Canadian cents. Inputs are normalized before use.
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function bounded(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError('Number out of range');
  }
  return value;
}

function cost(value) {
  return bounded(value, 0, Number.MAX_SAFE_INTEGER);
}

export function toCents(text) {
  const token = String(text).trim().replace(/^\$\s*/, '').replace(',', '.');
  if (!/^(?:[0-9]+(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$/.test(token)) {
    throw new RangeError('Enter a price with up to two decimals.');
  }
  const [whole, fractional = ''] = token.split('.');
  return cost(Number(whole + fractional.padEnd(2, '0')));
}

export function monthOrder(start) {
  bounded(start, 1, 12);
  return MONTHS.map((_, i) => (start + i - 1) % 12 + 1);
}

function monthly(plan, elapsed) {
  if (plan.change) {
    bounded(plan.change.after, 1, 23);
    cost(plan.change.rate);
  }
  cost(plan.rate);
  return plan.change && elapsed >= plan.change.after ? plan.change.rate : plan.rate;
}

function serviceCost(service) {
  if (!Array.isArray(service.months) || new Set(service.months).size !== service.months.length) {
    throw new RangeError('A service month must occur at most once.');
  }
  for (const m of service.months) bounded(m, 1, 12);
  return cost(cost(service.price) * service.months.length);
}

function annual(months) {
  const total = key => cost(months.reduce((sum, m) => sum + m[key], 0));
  const cable = total('cable'), replacement = total('replacement'), internet = total('internet');
  const internetBudget = cable - (replacement - internet);
  return {
    cable, replacement, internet, streams: total('streams'), upfront: total('upfront'),
    saving: cable - replacement,
    // Round down a hypothetical *flat* quote so it does not exceed the bundle.
    internetCeiling: internetBudget < 0 ? null : Math.floor(internetBudget / 12),
    months
  };
}

export function compare(plan) {
  const order = monthOrder(plan.start);
  const upfront = cost(cost(plan.device) + cost(plan.fees));
  const byService = plan.streams.map(serviceCost);
  let cumulative = 0;
  const months = [...order, ...order].map((month, i) => {
    const cable = monthly(plan.cable, i);
    const internet = monthly(plan.internet, i);
    const active = plan.streams.filter(s => s.months.includes(month));
    const streams = cost(active.reduce((sum, s) => sum + s.price, 0));
    const once = i === 0 ? upfront : 0;
    const replacement = cost(internet + streams + once);
    const saving = cable - replacement;
    cumulative = bounded(cumulative + saving, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
    return { month, index:i, cable, internet, streams, active, upfront:once, replacement, saving, cumulative };
  });

  // Only call a crossover payback if the balance stays nonnegative to month 24.
  const lastLoss = months.findLastIndex(m => m.cumulative < 0);
  const payback = months[lastLoss + 1] ?? null;
  const years = [annual(months.slice(0, 12)), annual(months.slice(12))];
  const fullYear = cost(plan.streams.reduce((sum, s) => sum + s.price * 12, 0));
  return { months, years, byService, payback, rotation: fullYear - years[0].streams };
}

// Only generated labels and numeric values are exported, never spreadsheet formulas or free text.
export function csv(months) {
  const fields = ['cable','internet','streams','upfront','replacement','saving','cumulative'];
  const lines = months.map(m => [
    m.index + 1, Math.floor(m.index / 12) + 1, MONTHS[m.month - 1],
    ...fields.map(k => (m[k] / 100).toFixed(2))
  ].join(','));
  return ['Bill,Year,Month,Bundle CAD,Internet CAD,Streaming CAD,Switching fees CAD,Switch total CAD,Saved CAD,Running savings CAD', ...lines].join('\r\n') + '\r\n';
}
