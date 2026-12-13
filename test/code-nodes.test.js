// Runs the Code-node logic of each workflow against sample data (no n8n needed).
// Usage: node test/code-nodes.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

function loadCode(wfFile, nodeName) {
  const wf = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'workflows', wfFile), 'utf8'));
  return wf.nodes.find((n) => n.name === nodeName).parameters.jsCode;
}
function run(code, items) {
  const $input = { all: () => items.map((json) => ({ json })) };
  return new Function('$input', code)($input).map((i) => i.json);
}
let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log('✓ ' + name); };

// ---- Telegram Shop Order Bot: Parse Order
const parse = loadCode('telegram-shop-order-bot.json', 'Parse Order');
const msg = (text) => ({ message: { text, chat: { id: 111 }, from: { id: 111, first_name: 'Ali', username: 'ali_t' } } });

t('order: valid Persian order is parsed and priced', () => {
  const [o] = run(parse, [msg('محصول: هودی\nتعداد: ۲\nتلفن: ۰۹۱۲۱۲۳۴۵۶۷\nآدرس: مشهد، وکیل‌آباد')]);
  assert.strictEqual(o.isOrder, true);
  assert.strictEqual(o.product, 'هودی');
  assert.strictEqual(o.quantity, 2);
  assert.strictEqual(o.total, 980000 * 2);
  assert.strictEqual(o.phone, '09121234567');
});
t('order: missing fields are reported', () => {
  const [o] = run(parse, [msg('محصول: ماگ\nتعداد: 1')]);
  assert.strictEqual(o.isOrder, false);
  assert.ok(o.missing.includes('آدرس') && o.missing.includes('شماره موبایل'));
});
t('order: unknown product is flagged for manual pricing', () => {
  const [o] = run(parse, [msg('محصول: لپ‌تاپ\nتعداد: 1\nتلفن: 09121234567\nآدرس: مشهد')]);
  assert.strictEqual(o.isOrder, true);
  assert.strictEqual(o.total, 0);
  assert.strictEqual(o.status, 'نیاز به قیمت‌گذاری');
});
t('order: /start returns the help flag', () => {
  const [o] = run(parse, [msg('/start')]);
  assert.strictEqual(o.isStart, true);
  assert.strictEqual(o.isOrder, false);
});

// ---- Website Lead -> Telegram: Normalize Lead
const lead = loadCode('website-lead-to-telegram.json', 'Normalize Lead');
t('lead: +98 phone is normalized to 09…', () => {
  const [l] = run(lead, [{ body: { name: 'Sara', phone: '+98 912 123 4567', message: 'Hi <b>' } }]);
  assert.strictEqual(l.phone, '09121234567');
  assert.strictEqual(l.phoneValid, true);
  assert.ok(l.alertText.includes('&lt;b&gt;'), 'HTML must be escaped for Telegram');
});
t('lead: honeypot and invalid contact are detected', () => {
  const [l] = run(lead, [{ body: { name: 'Bot', phone: '123', email: 'nope', website: 'http://spam' } }]);
  assert.strictEqual(l.contactValid, false);
  assert.ok(l.honeypot.length > 0);
});
t('lead: Persian digits and e-mail are accepted', () => {
  const [l] = run(lead, [{ body: { name: 'رضا', phone: '۰۹۱۵۱۲۳۴۵۶۷', email: 'Reza@Example.com' } }]);
  assert.strictEqual(l.phone, '09151234567');
  assert.strictEqual(l.email, 'reza@example.com');
  assert.strictEqual(l.emailValid, true);
});

// ---- Daily Sales Report: Build Daily Report
const report = loadCode('daily-sales-report.json', 'Build Daily Report');
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tehran' });
t('report: totals, top products and cancelled orders', () => {
  const rows = [
    { Date: today, 'Chat ID': '1', Product: 'هودی', Quantity: '2', Total: '1960000', Status: 'جدید' },
    { Date: today, 'Chat ID': '2', Product: 'ماگ', Quantity: '3', Total: '540000', Status: 'جدید' },
    { Date: today, 'Chat ID': '3', Product: 'کلاه', Quantity: '1', Total: '220000', Status: 'لغو شده' },
    { Date: '2000-01-01', 'Chat ID': '4', Product: 'ماگ', Quantity: '9', Total: '9999', Status: 'جدید' },
  ];
  const [r] = run(report, rows);
  assert.strictEqual(r.orders, 2);
  assert.strictEqual(r.items, 5);
  assert.strictEqual(r.revenue, 2500000);
  assert.strictEqual(r.topProducts[0].name, 'هودی');
});
t('report: empty day produces a friendly message', () => {
  const [r] = run(report, [{ Date: '2000-01-01' }]);
  assert.strictEqual(r.orders, 0);
  assert.ok(r.report.includes('سفارشی ثبت نشده'));
});

console.log(`\n${passed} tests passed`);
