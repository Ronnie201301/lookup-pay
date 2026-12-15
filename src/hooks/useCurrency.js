import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency as _fmt, getCurrencySymbol } from '@/utils/currencyUtils';

/**
 * Returns helpers scoped to the current enterprise's currency.
 *
 * Usage:
 *   const { fmt, symbol, currency } = useCurrency();
 *   fmt(19.99)   → "$19.99" | "ZiG 19.99" | "R 19.99"
 */
export function useCurrency() {
  const { enterprise } = useAuth();
  const currency = enterprise?.currency || 'USD';
  const symbol   = getCurrencySymbol(currency);
  const fmt      = (amount) => _fmt(amount, currency);
  return { fmt, symbol, currency };
}
