const test = require('node:test'), assert = require('node:assert/strict'), C = require('./calc.js');
const near = (a, b, t = 0.01) => assert.ok(Math.abs(a - b) <= t, `${a} is not near ${b}`);
const ca = C.offer({ name: 'CA', gross: 2800, hours: 36, weeks: 13, taxrate: 28, state: 5, housing: 2200, food: 100, trip: 600, taxhome: true });

test('federal tax at and across bracket edges', () => {
  assert.equal(C.fedTax(0), 0);
  assert.equal(C.fedTax(16100), 0);
  near(C.fedTax(16100 + 12400), 1240);
  near(C.fedTax(16100 + 50400), 1240 + 4560);
  near(C.fedTax(16100 + 105700), 5800 + 12166);
});
test('Social Security stops at the wage cap', () => {
  const at = C.weeklyTax(184500 / 52, 0) * 52, over = C.weeklyTax(194500 / 52, 0) * 52;
  near(over - at, 10000 * (.24 + .0145));
});
test('local pay, with overtime past 40 hours', () => {
  const L = C.local({ rate: 27.5, hours: 36, state: 0 });
  near(L.gross, 990); near(L.net, 990 - (1240 + (51480 - 16100 - 12400) * .12) / 52 - 990 * .0765);
  near(C.local({ rate: 20, hours: 50, state: 0 }).gross, 1100);
});
test('California example adds up', () => {
  const T = C.travel(ca);
  near(T.taxable, 1008); near(T.stipend, 1792);
  near(T.net, 2800 - T.tax - 2200 * 12 / 52 - 100 - 600 / 13);
});
test('no tax home: everything taxed, home rent saved', () => {
  const T = C.travel({ ...ca, taxhome: false, home: 900 });
  assert.equal(T.stipend, 0); assert.equal(T.taxable, 2800); near(T.homeSaved, 900 * 12 / 52);
});
test('break-even pay leaves exactly the local take-home', () => {
  for (const o of [ca, { ...ca, taxhome: false }, { ...ca, housing: 50000 }]) near(C.travel(o, C.breakEven(o, 837)).net, 837);
});
test('bad, negative, huge and damaged input stays finite and safe', () => {
  for (const raw of [null, 5, 'x', {}, { gross: 'abc', hours: 0, weeks: -3 }, { gross: 1e308, hours: '<img src=x>', name: {} }]) {
    const o = C.offer(raw);
    assert.equal(typeof o.name, 'string');
    for (const k in o) if (k !== 'name' && k !== 'taxhome') assert.ok(Number.isFinite(o[k]), k);
    for (const v of Object.values(C.travel(o))) assert.ok(Number.isFinite(v));
    assert.ok(o.hours >= 1 && o.weeks >= 1);
  }
});
