{
const $ = id => document.getElementById(id);
const money = n => (n <= -0.5 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
const signed = n => (n >= 0.5 ? '+' : '') + money(n);
// Builds elements with textContent, so nothing typed or saved is ever read as HTML
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

const OFFERS = 'travelNurseOffers', DRAFT = 'travelNurseDraft';
const FIELDS = { name: 'o_name', gross: 'o_gross', hours: 'o_hours', weeks: 'o_weeks', taxrate: 'o_taxrate', state: 'o_state', housing: 'c_housing', food: 'c_food', trip: 'c_trip', home: 'c_home' };
const LOCAL = { rate: 'l_rate', hours: 'l_hours', state: 'l_state' };

const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const values = map => Object.fromEntries(Object.entries(map).map(([k, id]) => [k, $(id).value]));

const readOffer = () => Calc.offer({ ...values(FIELDS), taxhome: $('c_taxhome').checked });
const stored = read(OFFERS);
let offers = Array.isArray(stored) ? stored.filter(o => o && typeof o === 'object').map(Calc.offer) : [];

const row = (cls, label, value) => { const r = el('tr', cls, el('td', '', label)); if (value === undefined) r.firstChild.colSpan = 2; else r.append(el('td', 'r', value)); return r; };

const renderSaved = L => {
  if (!offers.length) { $('saved').replaceChildren(el('p', 'empty', 'No saved offers yet. Fill in an offer and choose Save this offer to compare several side by side.')); return; }
  const scored = offers.map(o => ({ o, d: Calc.travel(o).net - L.net })).sort((a, b) => b.d - a.d);
  $('saved').replaceChildren(...scored.map(({ o, d }) => {
    const open = el('button', '', 'Open'), del = el('button', '', 'Delete');
    open.type = del.type = 'button';
    open.setAttribute('aria-label', 'Open ' + o.name);
    del.setAttribute('aria-label', 'Delete ' + o.name);
    open.onclick = () => { fill(o); $('o_name').focus(); };
    del.onclick = () => { offers = offers.filter(x => x !== o); write(OFFERS, offers); render(); };
    return el('div', 'offer',
      el('div', '', el('div', 'nm', o.name), el('div', 'meta', `${money(o.gross)}/wk · ${o.hours} hrs · ${o.weeks} wks`)),
      el('div', 'strong ' + (d >= 0 ? 'pos' : 'neg'), signed(d) + '/wk'),
      el('div', 'row', open, del));
  }));
};

const render = () => {
  const o = readOffer(), L = Calc.local(values(LOCAL)), T = Calc.travel(o), d = T.net - L.net;
  $('homeWrap').hidden = o.taxhome;
  $('thHint').textContent = o.taxhome
    ? "Stipends are only tax-free if you keep a real home you pay for while you travel. Your home rent is the same in both cases, so it isn't counted here."
    : 'Without a tax home, the whole weekly pay is taxed. In return, you may stop paying rent back home.';

  const ready = o.gross > 0;
  const verdict = !ready ? "Enter the offer's weekly pay"
    : d < 0 ? 'Not worth it: you would keep less than at home'
    : d < 250 ? 'Borderline: only a little more than home' : 'Worth it on the numbers';
  if ($('verdict').textContent !== verdict) $('verdict').textContent = verdict;
  $('verdict').className = 'verdict ' + (ready && d >= 250 ? 'pos' : 'neg');
  $('diff').textContent = ready ? signed(d) + ' a week' : '–';
  $('diff').className = 'big ' + (d >= 0 ? 'pos' : 'neg');
  $('diffSub').textContent = ready ? `About ${money(Math.abs(d) * o.weeks)} ${d >= 0 ? 'more' : 'less'} over ${o.weeks} weeks than staying at your local job, after taxes and travel costs.` : '';

  const noRate = ready && o.taxhome && o.taxrate === 0;
  $('warn').hidden = !noRate;
  $('warn').textContent = noRate ? 'Add the taxable hourly rate. Without it no tax is counted, so this result is too high.' : '';

  const bars = [['Local job, take-home', L.net, 'mute'], ['Travel, take-home before costs', T.pay, 'sky'], ['Travel, left after housing and food', T.net, 'pink']];
  const max = Math.max(1, ...bars.map(b => b[1]));
  $('bars').replaceChildren(...bars.map(([label, n, c]) => {
    const fillBar = el('div', 'fill ' + c);
    fillBar.style.width = Math.max(0, n / max * 100) + '%';
    return el('div', 'bar', el('div', 'lab', el('span', '', label), el('b', '', money(n))), el('div', 'track', fillBar));
  }));

  $('stats').replaceChildren(...[
    ['$' + (o.gross / o.hours).toFixed(2) + '/hr', 'Travel pay as an hourly rate'],
    ['$' + L.rate.toFixed(2) + '/hr', 'Your local rate'],
    [money(Calc.breakEven(o, L.net)), 'Weekly pay needed just to break even']
  ].map(([n, t]) => el('div', 'stat', el('div', 'n', n), el('div', 't', t))));

  const head = el('th', 'r', 'Per week');
  $('breakdown').replaceChildren(el('thead', '', el('tr', '', el('th', '', 'Travel'), head)), el('tbody', '',
    row('', 'Weekly pay', money(T.gross)),
    row('', 'Taxable part', money(T.taxable)),
    row('', 'Tax-free stipends', money(T.stipend)),
    row('', 'Taxes', money(-T.tax)),
    row('', 'Housing', money(-T.housing)),
    row('', 'Extra food and gas', money(-T.food)),
    row('', 'Trip there and back, spread out', money(-T.trip)),
    ...(o.taxhome ? [] : [row('', 'Rent saved at home', signed(T.homeSaved))]),
    row('tot', 'You keep', money(T.net)),
    row('head', 'Local job'),
    row('', `Pay (${L.hours} hrs at $${L.rate.toFixed(2)}${L.hours > 40 ? ', with overtime' : ''})`, money(L.gross)),
    row('', 'Taxes', money(-L.tax)),
    row('tot', 'You keep', money(L.net))));

  $('printInfo').textContent = `${o.name}: ${money(o.gross)} a week, ${o.hours} hours a week, ${o.weeks} weeks. Checked ${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}.`;
  renderSaved(L);
  write(DRAFT, { offer: { ...values(FIELDS), taxhome: o.taxhome }, local: values(LOCAL) });
};

const fill = o => {
  for (const k in FIELDS) if (k in o) $(FIELDS[k]).value = o[k];
  $('c_taxhome').checked = o.taxhome !== false;
  render();
};

$('f').addEventListener('input', render);
let timer;
$('f').addEventListener('submit', e => {
  e.preventDefault();
  const o = readOffer(), at = offers.findIndex(x => x.name.toLowerCase() === o.name.toLowerCase());
  if (at >= 0) offers[at] = o; else offers.push(o);
  const ok = write(OFFERS, offers);
  render();
  $('save').textContent = !ok ? "Couldn't save in this browser" : at >= 0 ? 'Updated' : 'Saved';
  clearTimeout(timer);
  timer = setTimeout(() => { $('save').textContent = 'Save this offer'; }, 1800);
  if (o.gross > 0 && $('printBox').showModal) {
    $('printTitle').textContent = ok ? 'Offer saved' : 'Your result is ready';
    if (!$('printBox').open) $('printBox').showModal();
  }
});
$('printNo').addEventListener('click', () => $('printBox').close());
$('printYes').addEventListener('click', () => { $('printBox').close(); window.print(); });
$('ex1').addEventListener('click', () => fill({ name: 'Arkansas LVN', gross: 1500, hours: 36, weeks: 13, taxrate: 26, state: 3, housing: 1100, food: 75, trip: 200, taxhome: true }));
$('ex2').addEventListener('click', () => fill({ name: 'California LVN', gross: 2800, hours: 36, weeks: 13, taxrate: 28, state: 5, housing: 2200, food: 100, trip: 600, taxhome: true }));

// Put back what was typed last time
const draft = read(DRAFT);
const restore = (map, saved) => { for (const k in map) if (saved && typeof saved[k] === 'string') $(map[k]).value = saved[k]; };
if (draft && typeof draft === 'object') {
  restore(LOCAL, draft.local);
  restore(FIELDS, draft.offer);
  if (draft.offer && draft.offer.taxhome === false) $('c_taxhome').checked = false;
}
render();
}
