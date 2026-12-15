import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import ReceiptDocument from '@/components/ReceiptDocument';
import { Printer, Share2, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Public shareable receipt page — no login required.
 * URL: /r/:token
 */
const PublicReceipt = () => {
  const { token }     = useParams();
  const receiptRef    = useRef(null);
  const [receipt,    setReceipt]    = useState(null);
  const [enterprise, setEnterprise] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');

  useEffect(() => { if (token) load(); }, [token]);

  const load = async () => {
    try {
      // Fetch receipt by public_token (anon policy allows this)
      const { data: rec, error: recErr } = await supabase
        .from('receipts')
        .select('*')
        .eq('public_token', token)
        .single();
      if (recErr || !rec) { setError('Receipt not found.'); return; }
      setReceipt(rec);

      // Fetch the enterprise (public data — business name, colors)
      const { data: ent } = await supabase
        .from('enterprises')
        .select('business_name, tagline, address, theme_color, payment_methods_details, currency')
        .eq('id', rec.enterprise_id)
        .single();
      setEnterprise(ent || { business_name: 'Business', theme_color: '#3B82F6' });
    } catch (e) {
      setError('Could not load receipt.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => window.print();

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: `Receipt ${receipt?.receipt_number}`, url: window.location.href });
    } else {
      await navigator.clipboard.writeText(window.location.href);
      alert('Link copied!');
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <Loader2 className="h-12 w-12 animate-spin text-blue-500 mx-auto" />
        <p className="mt-3 text-gray-500">Loading receipt…</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="text-center bg-white rounded-2xl shadow-xl p-10 max-w-sm w-full">
        <AlertCircle className="h-14 w-14 text-red-400 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-gray-800">Receipt Not Found</h1>
        <p className="text-gray-500 mt-2">{error}</p>
        <p className="text-xs text-gray-400 mt-4">The link may be invalid or expired.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 py-6 px-4">
      <div className="max-w-sm mx-auto space-y-4">
        {/* Action buttons — hidden on print */}
        <div className="print:hidden space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={handlePrint} variant="outline" className="w-full">
              <Printer className="h-4 w-4 mr-2" /> Print
            </Button>
            <Button onClick={handleShare} variant="outline" className="w-full">
              <Share2 className="h-4 w-4 mr-2" /> Share
            </Button>
          </div>
          <p className="text-center text-xs text-gray-400">
            Powered by <span className="font-semibold text-blue-500">LookUp Pay</span>
          </p>
        </div>

        <ReceiptDocument ref={receiptRef} receipt={receipt} enterprise={enterprise} />
      </div>
    </div>
  );
};

export default PublicReceipt;
