export const zone = 'America/Bogota';
const dateOptions = { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' };

export function localDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en', dateOptions).formatToParts(date);
  return ['year', 'month', 'day'].map((key) => parts.find((part) => part.type === key).value).join('-');
}

export function shiftMonth(month, offset) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}

export const monthName = (month, format = 'long') => new Intl.DateTimeFormat('es-CO', {
  timeZone: 'UTC', month: format,
}).format(new Date(month + '-01T00:00:00Z'));

export const money = (minor, currency) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency, currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: minor % 100 ? 2 : 0,
}).format(minor / 100);

export const percent = (value) => new Intl.NumberFormat('es-CO', {
  style: 'percent', maximumFractionDigits: 1,
}).format(value);

export function totals(rows) {
  const income = rows.reduce((sum, row) => sum + (row.type === 'income' ? row.amount_minor : 0), 0);
  const expense = rows.reduce((sum, row) => sum + (row.type === 'expense' ? row.amount_minor : 0), 0);
  return { income, expense, net: income - expense };
}
export const signed = (row) => (row.type === 'expense' ? -1 : 1) * row.amount_minor;
export const toDate = (value) => value?.toDate ? value.toDate() : new Date(value);
