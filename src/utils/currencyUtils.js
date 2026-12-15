/**
 * Currency utilities — supports USD, ZiG, ZAR and more.
 * The active currency is read from the enterprise object.
 * Pass the currency code explicitly to formatting functions,
 * or use the default (USD) for backwards compatibility.
 */

export const CURRENCIES = [
  { code: 'USD', symbol: '$',  name: 'US Dollar' },
  { code: 'ZiG', symbol: 'ZiG', name: 'Zimbabwe Gold (ZiG)' },
  { code: 'ZAR', symbol: 'R',  name: 'South African Rand' },
  { code: 'BWP', symbol: 'P',  name: 'Botswana Pula' },
  { code: 'GBP', symbol: '£',  name: 'British Pound' },
];

/** Return the symbol for a currency code, e.g. 'USD' → '$' */
export function getCurrencySymbol(code = 'USD') {
  return CURRENCIES.find(c => c.code === code)?.symbol ?? code;
}

/**
 * Format a number as currency.
 * @param {number} amount
 * @param {string} [currencyCode='USD']
 * @returns {string}  e.g. "$12.50" | "ZiG 12.50" | "R 12.50"
 */
export function formatCurrency(amount, currencyCode = 'USD') {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return `${getCurrencySymbol(currencyCode)}0.00`;
  }
  const rounded = roundCurrency(amount);
  const symbol  = getCurrencySymbol(currencyCode);
  // Single-char symbols go before the number; multi-char get a space
  if (symbol.length === 1) return `${symbol}${rounded.toFixed(2)}`;
  return `${symbol} ${rounded.toFixed(2)}`;
}

/**
 * Parse currency string to number.
 * @param {string} currencyString  e.g. "$12.50" or "ZiG 12.50"
 * @returns {number}
 */
export function parseCurrency(currencyString) {
  if (!currencyString || typeof currencyString !== 'string') return 0;
  const cleaned = currencyString.replace(/[^\d.]/g, '');
  const parsed  = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : roundCurrency(parsed);
}

/** Sum items array: each item needs qty and price. */
export function calculateSubtotal(items) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  return roundCurrency(
    items.reduce((sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0), 0)
  );
}

/** subtotal + tax − discount, floored at 0. */
export function calculateTotal(subtotal, tax = 0, discount = 0) {
  return roundCurrency(Math.max(0, (Number(subtotal) || 0) + (Number(tax) || 0) - (Number(discount) || 0)));
}

/** Round to 2 decimal places. */
export function roundCurrency(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return 0;
  return Math.round(amount * 100) / 100;
}

export function isValidAmount(amount) {
  const num = Number(amount);
  return !isNaN(num) && isFinite(num) && num >= 0;
}

export function getCurrencyValidationError(amount, fieldName = 'Amount') {
  if (amount === null || amount === undefined || amount === '') return `${fieldName} is required`;
  const num = Number(amount);
  if (isNaN(num))       return `${fieldName} must be a valid number`;
  if (!isFinite(num))   return `${fieldName} must be a finite number`;
  if (num < 0)          return `${fieldName} cannot be negative`;
  if (num > 999999999)  return `${fieldName} is too large`;
  return null;
}
