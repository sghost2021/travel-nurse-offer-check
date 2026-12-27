// Pay and tax maths only, no page code, so it can be tested with Node.
const Calc = (() => {
  // 2026 federal figures, single filer
  const DEDUCTION = 16100, SS_CAP = 184500;
  const BRACKETS = [[12400, .10], [50400, .12], [105700, .22], [201775, .24], [256225, .32], [640600, .35], [Infinity, .37]];
  // Largest value each number may take; smallest is 0 unless listed in MIN
  const MAX = { gross: 50000, hours: 168, weeks: 104, taxrate: 1000, state: 15, housing: 50000, food: 10000, trip: 50000, home: 50000 };
  const MIN = { hours: 1, weeks: 1 };

  const clamp = (v, lo, hi) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };

  // Turns anything (form values, old or damaged saved data) into a safe offer
  const offer = raw => {
    const r = raw && typeof raw === 'object' ? raw : {}, o = {};
    o.name = (typeof r.name === 'string' ? r.name.trim().slice(0, 80) : '') || 'Travel offer';
    for (const k in MAX) o[k] = clamp(r[k], MIN[k] || 0, MAX[k]);
    o.taxhome = r.taxhome !== false;
    return o;
  };

  const fedTax = annual => {
    const income = Math.max(0, annual - DEDUCTION);
    let tax = 0, low = 0;
    for (const [top, rate] of BRACKETS) {
      if (income <= low) break;
      tax += (Math.min(income, top) - low) * rate;
      low = top;
    }
    return tax;
  };
  const weeklyTax = (week, state) => {
    const year = week * 52;
    return (fedTax(year) + Math.min(year, SS_CAP) * .062 + year * .0145 + year * state / 100) / 52;
  };

  const local = raw => {
    const rate = clamp(raw.rate, 0, 1000), hours = clamp(raw.hours, 0, 168), state = clamp(raw.state, 0, 15);
    const gross = rate * (hours + Math.max(0, hours - 40) * .5);
    const tax = weeklyTax(gross, state);
    return { rate, hours, gross, tax, net: gross - tax };
  };

  const travel = (o, gross = o.gross) => {
    const taxable = o.taxhome ? Math.min(o.taxrate * o.hours, gross) : gross;
    const stipend = gross - taxable, tax = weeklyTax(taxable, o.state);
    const housing = o.housing * 12 / 52, trip = o.trip / o.weeks;
    const homeSaved = o.taxhome ? 0 : o.home * 12 / 52;
    const pay = gross - tax;
    return { gross, taxable, stipend, tax, housing, food: o.food, trip, homeSaved, pay, net: pay - housing - o.food - trip + homeSaved };
  };

  // Weekly pay at which travelling leaves the same as `target`
  const breakEven = (o, target) => {
    if (travel(o, 0).net >= target) return 0;
    let lo = 0, hi = 1000;
    while (travel(o, hi).net < target) hi *= 2;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (travel(o, m).net < target) lo = m; else hi = m; }
    return hi;
  };

  return { offer, fedTax, weeklyTax, local, travel, breakEven };
})();
if (typeof module !== 'undefined') module.exports = Calc;
