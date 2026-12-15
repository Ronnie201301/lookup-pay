import { forwardRef } from 'react';
import { formatCurrency } from '@/utils/currencyUtils';
import { format } from 'date-fns';

/**
 * Printable receipt document.
 * Pass a `ref` to this component and call `window.print()` to print it.
 * The component is also used as the on-screen receipt preview.
 */
const ReceiptDocument = forwardRef(({ receipt, enterprise }, ref) => {
  if (!receipt || !enterprise) return null;

  const businessName  = enterprise.business_name  || 'LookUp Pay';
  const tagline       = enterprise.tagline         || '';
  const address       = enterprise.address         || '';
  const themeColor    = enterprise.theme_color     || '#3B82F6';

  const createdAt = receipt.created_at
    ? format(new Date(receipt.created_at), 'dd MMM yyyy, HH:mm')
    : '';

  const paymentMethods = (enterprise.payment_methods_details || []).filter(m => m.enabled);

  return (
    <>
      {/* ── Print-only styles injected into <head> via a <style> tag ── */}
      <style>{`
        @media print {
          body > *:not(#receipt-print-root) { display: none !important; }
          #receipt-print-root { display: block !important; }
          @page { margin: 10mm; size: 80mm auto; }
        }
      `}</style>

      <div
        id="receipt-print-root"
        ref={ref}
        style={{ fontFamily: "'Courier New', Courier, monospace" }}
        className="bg-white text-gray-900 w-full max-w-sm mx-auto text-sm"
      >
        {/* ── Header ── */}
        <div
          className="text-white text-center py-5 px-4 rounded-t-xl"
          style={{ backgroundColor: themeColor }}
        >
          <h1 className="text-xl font-bold tracking-wide">{businessName}</h1>
          {tagline  && <p className="text-xs opacity-80 mt-0.5">{tagline}</p>}
          {address  && <p className="text-xs opacity-80 mt-0.5">{address}</p>}
        </div>

        {/* ── Receipt meta ── */}
        <div className="border-x border-gray-200 px-4 py-3 space-y-1 bg-gray-50">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Receipt #</span>
            <span className="font-bold text-gray-800">{receipt.receipt_number}</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500">
            <span>Date</span>
            <span className="font-medium text-gray-700">{createdAt}</span>
          </div>
          {(receipt.customer_name || receipt.customer_phone) && (
            <div className="flex justify-between text-xs text-gray-500">
              <span>Customer</span>
              <span className="font-medium text-gray-700 text-right">
                {receipt.customer_name || 'Walk-in'}
                {receipt.customer_phone && (
                  <span className="block text-gray-400">{receipt.customer_phone}</span>
                )}
              </span>
            </div>
          )}
        </div>

        {/* ── Divider ── */}
        <div className="border-x border-gray-200 px-4">
          <div className="border-t border-dashed border-gray-300 my-1" />
        </div>

        {/* ── Items ── */}
        <div className="border-x border-gray-200 px-4 py-2 space-y-2">
          <div className="grid grid-cols-12 text-xs font-bold text-gray-500 uppercase mb-1">
            <span className="col-span-6">Item</span>
            <span className="col-span-2 text-center">Qty</span>
            <span className="col-span-2 text-right">Price</span>
            <span className="col-span-2 text-right">Sub</span>
          </div>

          {(receipt.items || []).map((item, i) => (
            <div key={i} className="grid grid-cols-12 text-xs py-1 border-b border-gray-100 last:border-0">
              <span className="col-span-6 font-medium text-gray-800 truncate pr-1">{item.name}</span>
              <span className="col-span-2 text-center text-gray-600">{item.qty}</span>
              <span className="col-span-2 text-right text-gray-600">{formatCurrency(item.price)}</span>
              <span className="col-span-2 text-right font-semibold text-gray-800">{formatCurrency(item.subtotal)}</span>
            </div>
          ))}
        </div>

        {/* ── Divider ── */}
        <div className="border-x border-gray-200 px-4">
          <div className="border-t border-dashed border-gray-300 my-1" />
        </div>

        {/* ── Totals ── */}
        <div className="border-x border-gray-200 px-4 py-2 space-y-1">
          {receipt.discount > 0 && (
            <div className="flex justify-between text-xs text-gray-500">
              <span>Subtotal</span>
              <span>{formatCurrency(receipt.subtotal)}</span>
            </div>
          )}
          {receipt.tax > 0 && (
            <div className="flex justify-between text-xs text-gray-500">
              <span>Tax</span>
              <span>{formatCurrency(receipt.tax)}</span>
            </div>
          )}
          {receipt.discount > 0 && (
            <div className="flex justify-between text-xs text-green-600">
              <span>Discount</span>
              <span>-{formatCurrency(receipt.discount)}</span>
            </div>
          )}

          <div
            className="flex justify-between items-center pt-2 mt-1 border-t-2 border-gray-800"
          >
            <span className="text-base font-bold text-gray-900">TOTAL</span>
            <span className="text-xl font-bold" style={{ color: themeColor }}>
              {formatCurrency(receipt.total_amount)}
            </span>
          </div>
        </div>

        {/* ── Payment method ── */}
        <div className="border-x border-gray-200 px-4 py-2 bg-gray-50">
          <p className="text-xs text-gray-500">
            Paid via{' '}
            <span className="font-semibold text-gray-800">
              {receipt.payment_method_label || receipt.payment_method_type || 'Cash'}
            </span>
          </p>
        </div>

        {/* ── Payment details (EcoCash number etc.) ── */}
        {paymentMethods.length > 0 && (
          <div className="border-x border-gray-200 px-4 pb-3 pt-1 space-y-0.5">
            {paymentMethods.map((m, i) => (
              m.account ? (
                <p key={i} className="text-xs text-gray-500">
                  {m.provider}: <span className="font-medium text-gray-700">{m.account}</span>
                </p>
              ) : null
            ))}
          </div>
        )}

        {/* ── Footer ── */}
        <div
          className="text-white text-center py-4 px-4 rounded-b-xl mt-1"
          style={{ backgroundColor: themeColor }}
        >
          <p className="text-sm font-bold">Thank you for your business! 🙏</p>
          <p className="text-xs opacity-70 mt-1">Powered by LookUp Pay</p>
        </div>
      </div>
    </>
  );
});

ReceiptDocument.displayName = 'ReceiptDocument';
export default ReceiptDocument;
