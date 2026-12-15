import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import { queryOptimizer } from '@/services/queryOptimizer';
import { usePaginatedQuery } from '@/hooks/useIndexedDBCache';
import { ChevronLeft, Plus, FileText, Calendar, User, DollarSign, Loader2, Printer, Send, Share2, X, Link, Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import logo from '@/assets/logo.png';
import ReceiptDocument from '@/components/ReceiptDocument';
import { formatReceiptMessage, sendWhatsAppMessage } from '@/utils/messageFormatter';
import { useToast } from '@/hooks/use-toast';
import db from '@/services/db';
import { supabase } from '@/integrations/supabase/client';

const ReceiptList = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const { fmt } = useCurrency();
  const { toast } = useToast();
  const receiptRef = useRef(null);
  const [dateFilter, setDateFilter] = useState('all');
  const [allReceipts, setAllReceipts] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Paginated query function
  const paginatedQueryFn = useCallback(async (offset, limit) => {
    if (!enterprise) return [];
    return await queryOptimizer.getReceiptsPaginated(enterprise.id, offset, limit, {});
  }, [enterprise]);

  const { data: receipts, loading, hasMore, loadMore } = usePaginatedQuery(paginatedQueryFn, 20);

  useEffect(() => {
    if (enterprise) {
      loadInitialData();
    }
  }, [enterprise]);

  const loadInitialData = async () => {
    setInitialLoading(true);
    await loadMore();
    setInitialLoading(false);
  };

  // Filter receipts by date (in memory, already paginated)
  const filteredReceipts = receipts.filter(r => {
    const now = new Date();
    const createdAt = new Date(r.created_at);

    if (dateFilter === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return createdAt >= startOfDay;
    } else if (dateFilter === 'week') {
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);
      return createdAt >= startOfWeek;
    } else if (dateFilter === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return createdAt >= startOfMonth;
    }
    return true; // 'all'
  });

  const formatDateTime = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500/10 text-green-600 hover:bg-green-500/20';
      case 'voided':
        return 'bg-gray-500/10 text-gray-600 hover:bg-gray-500/20';
      case 'refunded':
        return 'bg-red-500/10 text-red-600 hover:bg-red-500/20';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const totalAmount = filteredReceipts
    .filter(r => r.status === 'completed')
    .reduce((sum, r) => sum + r.total_amount, 0);
  const handlePrint = () => window.print();

  const handleShare = async (receipt) => {
    const message = formatReceiptMessage(receipt, enterprise);
    if (navigator.share) {
      try { await navigator.share({ title: `Receipt ${receipt.receipt_number}`, text: message }); }
      catch (_) {}
    } else {
      await navigator.clipboard.writeText(message);
      toast({ title: 'Copied', description: 'Receipt text copied to clipboard.' });
    }
  };

  const handleWhatsApp = (receipt) => {
    const message = formatReceiptMessage(receipt, enterprise);
    sendWhatsAppMessage(receipt.customer_phone || '', message);
  };

  const handleCopyLink = async (receipt) => {
    if (!receipt.public_token) {
      toast({ title: 'No link available', description: 'This receipt does not have a shareable link.', variant: 'destructive' });
      return;
    }
    const link = `${window.location.origin}/r/${receipt.public_token}`;
    await navigator.clipboard.writeText(link);
    toast({ title: 'Link copied!', description: 'Share this link with the customer.' });
  };

  const handleVoid = async (receipt) => {
    if (!confirm(`Void receipt ${receipt.receipt_number}? This cannot be undone.`)) return;
    const updated = { ...receipt, status: 'voided', updated_at: new Date(), version: (receipt.version||1)+1 };
    await db.receipts.put(updated);
    await db.sync_queue.add({ table_name:'receipts', record_id: receipt.id, operation:'update', data:{ status:'voided', version: updated.version }, created_at: new Date() });
    try { await supabase.from('receipts').update({ status:'voided' }).eq('id', receipt.id); } catch(_){}
    queryOptimizer.invalidate('receipts', enterprise.id);
    setSelectedReceipt(null);
    toast({ title: `Receipt ${receipt.receipt_number} voided` });
    loadMore(); // refresh list
  };

  const FilterButton = ({ value, label }) => (
    <Button
      variant={dateFilter === value ? 'default' : 'outline'}
      onClick={() => setDateFilter(value)}
      className={dateFilter === value ? 'bg-primary text-primary-foreground' : ''}
    >
      {label}
    </Button>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors"
              >
                <ChevronLeft className="h-6 w-6 stroke-[3]" />
              </button>
              <img src={logo} alt="Logo" className="h-10 w-10 rounded" />
              <div>
                <h1 className="text-xl font-bold text-foreground">Receipts</h1>
                <p className="text-sm text-muted-foreground">{filteredReceipts.length} receipts</p>
              </div>
            </div>
            <Button
              onClick={() => navigate('/receipts/new')}
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs md:text-sm px-2 md:px-4"
            >
              <Plus className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">New Receipt</span>
              <span className="sm:hidden">New</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Filters and Stats */}
      <div className="container mx-auto px-4 py-6 space-y-4">
        {/* Date Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground mr-2">Filter by:</span>
              <FilterButton value="all" label="All Time" />
              <FilterButton value="today" label="Today" />
              <FilterButton value="week" label="This Week" />
              <FilterButton value="month" label="This Month" />
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Receipts</p>
                  <p className="text-2xl font-bold text-foreground">{filteredReceipts.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <DollarSign className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Sales</p>
                  <p className="text-2xl font-bold text-foreground">{formatCurrency(totalAmount)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-secondary/10">
                  <DollarSign className="h-5 w-5 text-secondary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Average Sale</p>
                  <p className="text-2xl font-bold text-foreground">
                    {filteredReceipts.length > 0 
                      ? formatCurrency(totalAmount / filteredReceipts.length)
                      : formatCurrency(0)
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Receipts List */}
      <div className="container mx-auto px-4 pb-6">
        {initialLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground mt-4">Loading receipts...</p>
          </div>
        ) : filteredReceipts.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {receipts.length === 0 ? 'No receipts yet' : 'No receipts found'}
            </h3>
            <p className="text-muted-foreground mb-6">
              {receipts.length === 0 
                ? 'Create your first receipt to get started'
                : 'Try changing your filter options'
              }
            </p>
            {receipts.length === 0 && (
              <Button
                onClick={() => navigate('/receipts/new')}
                className="bg-primary hover:bg-primary/90"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create First Receipt
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredReceipts.map((receipt) => (
              <Card 
                key={receipt.id} 
                className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer active:scale-[0.98]"
                onClick={() => setSelectedReceipt(receipt)}
              >
                <CardContent className="p-5">
                  {/* Header */}
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="h-4 w-4 text-primary" />
                        <span className="font-semibold text-foreground">
                          {receipt.receipt_number}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(receipt.created_at)}
                      </p>
                    </div>
                    <Badge className={getStatusColor(receipt.status)}>
                      {receipt.status}
                    </Badge>
                  </div>

                  {/* Customer Info */}
                  {(receipt.customer_name || receipt.customer_phone) && (
                    <div className="flex items-center gap-2 mb-3 text-sm text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>
                        {receipt.customer_name || 'Walk-in Customer'}
                        {receipt.customer_phone && ` • ${receipt.customer_phone}`}
                      </span>
                    </div>
                  )}

                  {/* Items Summary */}
                  <div className="mb-3 py-3 border-t border-b border-border">
                    <p className="text-sm text-muted-foreground mb-2">
                      {receipt.items?.length || 0} item(s)
                    </p>
                    <div className="space-y-1">
                      {receipt.items?.slice(0, 2).map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span className="text-foreground">
                            {item.name} x{item.qty}
                          </span>
                          <span className="text-muted-foreground">
                            {formatCurrency(item.subtotal)}
                          </span>
                        </div>
                      ))}
                      {receipt.items?.length > 2 && (
                        <p className="text-xs text-muted-foreground italic">
                          +{receipt.items.length - 2} more item(s)
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Total */}
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-muted-foreground">
                      <span className="capitalize">{receipt.payment_method_type}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="text-xl font-bold text-primary">
                        {formatCurrency(receipt.total_amount)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Load More Button */}
          {hasMore && (
            <div className="flex justify-center mt-6">
              <Button
                onClick={loadMore}
                disabled={loading}
                variant="outline"
                className="w-full md:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Loading more...
                  </>
                ) : (
                  'Load More Receipts'
                )}
              </Button>
            </div>
          )}
        </>
        )}
      </div>
      {/* Receipt Detail Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 overflow-y-auto py-6 px-4">
          <div className="w-full max-w-sm space-y-4">

            {/* Modal action buttons */}
            <div className="print:hidden flex flex-col gap-3">
              <Button
                onClick={() => handleWhatsApp(selectedReceipt)}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 text-base"
              >
                <Send className="mr-2 h-5 w-5" />
                Send via WhatsApp
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button onClick={handlePrint} variant="outline" className="w-full font-semibold py-3">
                  <Printer className="mr-2 h-4 w-4" /> Print
                </Button>
                <Button onClick={() => handleShare(selectedReceipt)} variant="outline" className="w-full font-semibold py-3">
                  <Share2 className="mr-2 h-4 w-4" /> Share
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button onClick={() => handleCopyLink(selectedReceipt)} variant="outline" className="w-full">
                  <Link className="mr-2 h-4 w-4" /> Copy Link
                </Button>
                {selectedReceipt.status === 'completed' && (
                  <Button onClick={() => handleVoid(selectedReceipt)} variant="outline" className="w-full text-destructive border-destructive hover:bg-destructive/10">
                    <Ban className="mr-2 h-4 w-4" /> Void
                  </Button>
                )}
              </div>
              <Button
                onClick={() => setSelectedReceipt(null)}
                variant="ghost"
                className="w-full text-white hover:text-gray-200"
              >
                <X className="mr-2 h-4 w-4" /> Close
              </Button>
            </div>

            {/* The receipt document */}
            <ReceiptDocument ref={receiptRef} receipt={selectedReceipt} enterprise={enterprise} />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReceiptList;
