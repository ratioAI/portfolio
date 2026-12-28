// Datumshilfen auf Basis von ISO-Strings (YYYY-MM-DD), rechnen in UTC, damit
// Sommer-/Winterzeit keine Tage verschluckt.

export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function parseIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIso(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  const d = parseIso(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

export function diffDays(a, b) {
  return Math.round((parseIso(b) - parseIso(a)) / 86400000);
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

export function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return toIso(d).slice(0, 7);
}

export function formatLong(iso) {
  const d = parseIso(iso);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatShort(iso) {
  const d = parseIso(iso);
  const month = MONTHS[d.getUTCMonth()];
  return `${d.getUTCDate()}. ${month.length > 4 ? month.slice(0, 3) + '.' : month} ${d.getUTCFullYear()}`;
}

export function weekday(iso) {
  return WEEKDAYS[parseIso(iso).getUTCDay()];
}

export function formatMoney(value) {
  const hasCents = Math.round(value * 100) % 100 !== 0;
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(value);
}

export const nightsText = (n) => (n === 1 ? '1 Nacht' : `${n} Nächte`);

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Kurzer Zeitraum, z. B. „8. bis 12. Jan.“ oder „30. Jan. bis 2. Feb.“ */
export function formatRange(start, end) {
  const withoutYear = (iso) => formatShort(iso).slice(0, -5);
  const isSameMonth = monthKey(start) === monthKey(end);
  return `${isSameMonth ? `${parseIso(start).getUTCDate()}.` : withoutYear(start)} bis ${withoutYear(end)}`;
}
