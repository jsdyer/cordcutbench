import { example, checklist } from './config.mjs';
import { MONTHS, compare, csv, monthOrder, toCents } from './model.mjs';

const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD'});
const money = n => fmt.format(n / 100);
const edit = n => String(n / 100);
const month = m => MONTHS[m.month - 1];
const year = m => m.index < 12 ? 1 : 2;
const node = (tag, text, cls) => {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (cls) item.className = cls;
  return item;
};
function button(text, action, cls) {
  const b = node('button', text, cls);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
function textField(value, label) {
  const input = node('input');
  input.type = 'text';
  input.value = value;
  input.setAttribute('aria-label', label);
  return input;
}
function set(id, text) {
  const item = $(id);
  if (item.textContent !== text) item.textContent = text;
}
function itemLabel(s) {
  return s.name.value.trim() || 'Service ' + s.number;
}

let selected = 0;
let serial = 0;
let rows = [];
let calculation;
let plan;
const columns = [];
const checks = [];
const order = () => monthOrder(Number($('start').value));
const dirty = () => set('mode', 'Your plan');

function arrange(s) {
  for (const m of order()) s.calendar.append(s.days[m - 1]);
}
function addStream(stream) {
  const number = ++serial;
  const entry = node('div', undefined, 'stream');
  entry.id = 'stream-' + (number - 1);
  const name = textField(stream.name, 'Service ' + number + ' name');
  name.placeholder = 'Service name';
  const price = textField(edit(stream.price), 'Service ' + number + ' monthly price');
  price.inputMode = 'decimal';
  price.required = true;
  const nameLabel = node('label', 'Service');
  nameLabel.append(name);
  const priceLabel = node('label', 'Monthly price');
  const cash = node('div', undefined, 'cash');
  cash.append(price);
  priceLabel.append(cash);
  const head = node('div', undefined, 'stream-head');
  const calendar = node('div', undefined, 'months');
  calendar.setAttribute('role', 'group');
  const days = MONTHS.map((short, i) => {
    const day = button(short, () => {
      day.setAttribute('aria-pressed', day.getAttribute('aria-pressed') !== 'true');
      changed();
    });
    day.setAttribute('aria-pressed', stream.months.includes(i + 1));
    return day;
  });
  const label = node('strong');
  const s = { name, number, price, days, calendar, label };
  rows.push(s);
  const remove = button('×', () => {
    entry.remove();
    rows = rows.filter(row => row !== s);
    $('add').focus();
    changed();
  }, 'remove');
  remove.setAttribute('aria-label', 'Remove service ' + number);
  head.append(nameLabel, priceLabel, remove);
  arrange(s);
  const selectAll = enabled => {
    for (const day of days) day.setAttribute('aria-pressed', enabled);
    changed();
  };
  const tools = node('div', undefined, 'season');
  tools.append(button('All year', () => selectAll(true), 'all-months'),
    button('None', () => selectAll(false)), label);
  entry.append(head, tools, calendar);
  $('rows').append(entry);
  return name;
}

function addCheck(text = '') {
  const row = node('div', undefined, 'check-row');
  const box = node('input');
  box.type = 'checkbox';
  const name = node('textarea');
  name.rows = 2;
  name.value = text;
  name.setAttribute('aria-label','Viewing requirement');
  name.autocomplete = 'off';
  name.placeholder = 'Team, channel or show';
  const item = {name, box};
  checks.push(item);
  const remove = button('×', () => {
    checks.splice(checks.indexOf(item), 1);
    row.remove();
    $('add-item').focus();
    updateChecks();
  }, 'remove');
  const updateLabel = () => {
    const caption = name.value.trim() || 'new item';
    box.setAttribute('aria-label', 'Confirmed ' + caption);
    remove.setAttribute('aria-label', 'Remove ' + caption);
  };
  updateLabel();
  name.oninput = () => {
    box.checked = false;
    updateLabel();
    updateChecks();
  };
  box.onchange = updateChecks;
  row.append(box, name, remove);
  $('list').append(row);
  updateChecks();
  return name;
}
function updateChecks() {
  const count = checks.filter(item => !item.box.checked).length;
  set('remaining', !checks.length ? 'No items' : count ? count + ' to check' : 'All checked');
}

function readPlan() {
  const invalid = [];
  function price(input) {
    try {
      const n = toCents(input.value);
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      return n;
    } catch {
      input.setAttribute('aria-invalid','true');
      input.setAttribute('aria-describedby','problem');
      invalid.push(input);
      return null;
    }
  }
  function bill(id) {
    const later = $(id + '-change').checked;
    $(id + '-later').hidden = !later;
    const rate = price($(id));
    const change = later ? {
      after: Number($(id + '-after').value),
      rate: price($(id + '-rate'))
    } : null;
    return {rate, change};
  }
  const input = {
    start: Number($('start').value),
    cable: bill('cable'), internet: bill('internet'),
    device: price($('device')), fees: price($('fees')),
    streams: rows.map(s => {
      const name = itemLabel(s);
      s.calendar.setAttribute('aria-label', 'Paid months for ' + name);
      const months = s.days.flatMap((day, i) => day.getAttribute('aria-pressed') === 'true' ? [i + 1] : []);
      return {name, months, price: price(s.price)};
    })
  };
  if (invalid.length) throw new RangeError('Fill each highlighted price with a non-negative amount such as 19.99 or 0.');
  return input;
}

function makeChart() {
  for (let i=0; i<12; i++) {
    const bar = button('', () => {
      selected = i + (selected >= 12 ? 12 : 0);
      selectMonth();
    });
    const area = node('span', undefined, 'bars');
    const a = node('i'), b = node('i');
    area.append(a,b);
    const label = node('span');
    bar.append(area, label);
    $('chart').append(bar);
    columns.push({bar, a, b, label});
  }
}
function selectMonth() {
  const m = calculation.months[selected];
  columns.forEach(({bar}, i) => bar.setAttribute('aria-pressed', i === selected % 12));
  const detail = node('p');
  const included = m.active.map(service => service.name + ' ' + money(service.price));
  const costs = ['Internet ' + money(m.internet), ...included];
  if (m.index === 0 && m.upfront) costs.push('Switching costs ' + money(m.upfront));
  detail.textContent = costs.join(' + ') + ' = ' + money(m.replacement);
  $('point').replaceChildren(
    node('strong', month(m) + ' · Bundle ' + money(m.cable) + ' vs. switch ' + money(m.replacement)),
    detail
  );
  for (const row of $('bills-body').children) row.classList.toggle('selected', row.sectionRowIndex === selected % 12);
}

const fields = ['cable','internet','streams','upfront','replacement','saving','cumulative'];
function writeRows(table, data) {
  const body = table.tBodies[0], footer = table.tFoot;
  const row = (target, label, record) => {
    const tr = node('tr');
    const th = node('th', label);
    th.scope = 'row';
    tr.append(th);
    for (const key of fields) tr.append(node('td', money(record[key])));
    target.append(tr);
  };
  table.caption.textContent = 'Year ' + year(data.months[0]) + ' · Canadian dollars';
  body.replaceChildren();
  footer.replaceChildren();
  for (const m of data.months) row(body, month(m), m);
  row(footer, 'Total', {...data, cumulative: data.months.at(-1).cumulative});
}

function renderBills() {
  if (!calculation) return;
  const y = selected >= 12 ? 2 : 1;
  const result = calculation.years[y - 1];
  $('yr1').setAttribute('aria-pressed', y === 1);
  $('yr2').setAttribute('aria-pressed', y === 2);
  set('next-year', 'Show year ' + (3 - y));
  set('legend', 'Year ' + y + ' · CAD. Saved = bundle − switch total. Running savings start at bill one. Negative amounts mean you pay more by switching.');
  const peak = Math.max(...result.months.flatMap(m => [m.cable, m.replacement]));
  set('peak', 'Peak ' + money(peak) + ' CAD');
  const max = peak || 1;
  for (const [i, m] of result.months.entries()) {
    const {bar, a, b, label} = columns[i];
    a.style.height = 100 * m.cable / max + '%';
    b.style.height = 100 * m.replacement / max + '%';
    label.textContent = month(m);
    bar.setAttribute('aria-label', month(m) + ', year ' + y + ', bundle ' + money(m.cable) + ', switch ' + money(m.replacement));
  }
  writeRows(document.querySelector('#bills table'), result);
  selectMonth();
}
function update() {
  let issue;
  try {
    plan = readPlan();
    calculation = compare(plan);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    issue = error.message === 'Number out of range' ? 'This price is too large for a precise comparison.' : error.message;
    calculation = null;
  }
  $('results').hidden = $('bills').querySelector('.scroll').hidden = $('next-year').hidden = Boolean(issue);
  $('compact').hidden = Boolean(issue);
  $('problem').hidden = $('bill-warning').hidden = !issue;
  set('problem', issue || '');
  $('jump').href = '#verdict';
  if (issue) {
    set('status', 'Check your prices');
    set('saving', '—');
    set('totals', 'Enter prices to see your estimate.');
    set('jump', 'Check prices →');
    for (const s of rows) s.label.textContent = '';
    for (const key of ['stream-total','rotation','legend']) set(key, '');
    return;
  }
  const {years:[first, second], payback, rotation, byService} = calculation;
  const direction = first.saving > 0 ? 'save' : first.saving < 0 ? 'pay extra' : 'break even';
  set('status', 'Year one · You ' + direction);
  $('verdict').classList.toggle('extra', first.saving < 0);
  set('saving', money(Math.abs(first.saving)));
  set('totals', 'Bundle ' + money(first.cable) + '  /  Switch ' + money(first.replacement));
  set('year-two', second.saving === 0 ? 'Even' : money(Math.abs(second.saving)) + (second.saving < 0 ? ' extra' : ' saved'));
  set('payback', payback ? month(payback) + ' · Year ' + year(payback) : 'No lasting gain in 24 months');
  const target = first.internetCeiling;
  set('limit', target === null
    ? 'Even free internet would leave you paying more in year one. Check your streaming and upfront costs.'
    : 'A flat quote of ' + money(target) + ' a month or less keeps the switch within your year-one bundle cost. This replaces any internet promo.');
  set('stream-total', money(first.streams));
  rows.forEach((s, i) => {
    const count = plan.streams[i].months.length;
    s.label.textContent = count + ' mo · ' + money(byService[i]);
  });
  set('rotation', rotation ? 'You avoid ' + money(rotation) + ' a year compared with keeping all listed services active for 12 months.' : '');
  set('jump', 'Year 1 · ' + direction + ' ' + money(Math.abs(first.saving)) + ' →');
  renderBills();
}

function changed() {
  dirty();
  update();
}
function reset(blank) {
  const source = blank ? {
    start: example.start, cable: {rate:0}, internet: {rate:0}, device:0, fees:0, streams:[]
  } : example;
  selected = serial = 0;
  rows = [];
  $('rows').replaceChildren();
  $('start').value = source.start;
  for (const key of ['cable','internet']) {
    const bill = source[key];
    $(key).value = edit(bill.rate);
    $(key + '-change').checked = Boolean(bill.change);
    $(key + '-after').value = bill.change?.after ?? 6;
    $(key + '-rate').value = edit(bill.change?.rate ?? bill.rate);
    $(key + '-rate').dataset.edited = bill.change ? 'yes' : '';
  }
  for (const key of ['device','fees']) $(key).value = edit(source[key]);
  source.streams.forEach(addStream);
  set('mode', blank ? 'Your plan' : 'Editable example');
  update();
}

function buildPrint() {
  const paper = $('paper');
  paper.replaceChildren(node('h2', 'Cord Cut Bench · ' + $('mode').textContent));
  if (!calculation) {
    paper.append(node('p', 'Please correct your plan before printing.'));
    return;
  }
  const {cable, internet, device, fees, streams} = plan;
  const rate = b => money(b.rate) + (b.change ? ' then ' + money(b.change.rate) + ' after ' + b.change.after + ' bills' : '');
  paper.append(
    node('strong', $('status').textContent + ' ' + $('saving').textContent + ' · Year two ' + $('year-two').textContent + ' · Break-even ' + $('payback').textContent),
    node('p', 'Monthly bundle ' + rate(cable) + ' · Internet ' + rate(internet) + ' · Hardware ' + money(device) + ' · Fees ' + money(fees)),
    node('p', $('limit').textContent)
  );
  for (const stream of streams) {
    const labels = order().filter(m => stream.months.includes(m)).map(m => MONTHS[m-1]);
    paper.append(node('p', stream.name + ' · ' + money(stream.price) + '/mo · ' + (labels.join(', ') || 'No months selected')));
  }
  const table = document.querySelector('#bills table');
  for (const annual of calculation.years) {
    const copy = table.cloneNode(true);
    copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    writeRows(copy, annual);
    paper.append(copy);
  }
  paper.append(node('p', 'Saved = bundle − switch total. Break-even requires running savings to stay nonnegative through bill 24. Full months at entered prices.'),
    node('p', 'Viewing checks · ' + checks.map(item => (item.box.checked ? '[x] ' : '[ ] ') + item.name.value).join(' · ')),
    node('p', 'coolcode.ca/cordcutbench/ · By Jeffrey Dyer'));
}
window.addEventListener('beforeprint', buildPrint);
window.addEventListener('afterprint', () => $('paper').replaceChildren());
$('print').onclick = () => window.print();
$('csv').onclick = () => {
  const file = new Blob([csv(calculation.months)], {type:'text/csv;charset=utf-8'});
  const link = node('a');
  link.href = URL.createObjectURL(file);
  link.download = 'cord-cut-bench-bills.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
MONTHS.forEach((name,i) => $('start').add(new Option(name,i + 1)));
for (const key of ['cable','internet']) {
  for (let i=1;i<24;i++) $(key + '-after').add(new Option(String(i), i));
}
$('start').oninput = () => rows.forEach(arrange);
$('detail-toggle').onchange = e => $('bills').classList.toggle('show-all',e.target.checked);
$('inputs').onsubmit = e => e.preventDefault();
$('inputs').oninput = e => {
  for (const key of ['cable','internet']) {
    if (e.target === $(key + '-rate')) $(key + '-rate').dataset.edited = 'yes';
    if (e.target === $(key) && !$(key + '-rate').dataset.edited) $(key + '-rate').value = e.target.value;
  }
  changed();
};
$('add').onclick = () => {
  const name = addStream({name:'', price:0, months:order()});
  name.focus();
  changed();
};
$('add-item').onclick = () => addCheck().focus();
$('restore').onclick = () => reset(false);
$('blank').onclick = () => { reset(true); $('cable').focus(); };
for (const y of [1,2]) $('yr' + y).onclick = () => {
  selected = (y - 1) * 12 + selected % 12;
  renderBills();
};
$('next-year').onclick = () => { selected = (selected + 12) % 24; renderBills(); };
makeChart();
reset(false);
checklist.forEach(addCheck);
$('planner').hidden = false;

// Keep a tappable estimate near the editors on short screens only.
if ('IntersectionObserver' in window) {
  const viewer = new IntersectionObserver(entries => {
    const top = entries[0].boundingClientRect.top;
    $('jump').classList.toggle('away', entries[0].isIntersecting || top < 0);
  });
  viewer.observe($('verdict'));
}
