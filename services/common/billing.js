// Calendar months in Kotli (UTC+5), clamped to the last day of short months.
function addMonths(start, months) {
  const offset = 5 * 3600000;
  const d = new Date(Date.parse(start) + offset);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months, 1);
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0));
  d.setUTCDate(Math.min(day, end.getUTCDate()));
  return new Date(d.getTime() - offset).toISOString();
}
const expired = r => !!r.expires_at && new Date(r.expires_at).getTime() <= Date.now();
const active = r => r.subscription_active && !expired(r);
function payment(r, details) {
  const paidAt = new Date().toISOString();
  const startsAt = r.expires_at && !expired(r) ? new Date(r.expires_at).toISOString() : paidAt;
  return { ...details, paidAt, startsAt, endsAt: addMonths(startsAt, details.months) };
}
function mobile(value) {
  const n = String(value || '').replace(/[ ()-]/g, '');
  const match = /^(?:0|[+]?92)?(3[0-9]{9})$/.exec(n);
  return match ? '+92' + match[1] : '';
}
module.exports = { addMonths, active, expired, payment, mobile };
