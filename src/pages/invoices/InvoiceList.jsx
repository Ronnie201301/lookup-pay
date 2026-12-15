import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { processReceipt } from '@/services/receiptService';
import { formatCurrency } from '@/utils/currencyUtils';
import { formatPhoneDisplay } from '@/utils/phoneUtils';
import { formatInvoiceMessage, sendWhatsAppMessage } from '@/utils/messageFormatter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Plus, Search, Calendar, FileText, DollarSign } from 'lucide-react';

const InvoiceList = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [dateFilter, setDateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showConvertDialog, setShowConvertDialog] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    loadInvoices();
  }, [enterprise]);

  useEffect(() => {
    filterInvoices();
  }, [invoices, dateFilter, statusFilter]);

  const loadInvoices = async () => {
    try {
      if (!enterprise) return;
      
      const allInvoices = await db.invoices
        .where('enterprise_id')
        .equals(enterprise.id)
        .reverse()
        .sortBy('created_at');
      
      setInvoices(allInvoices);
    } catch (error) {
      console.error('Error loading invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterInvoices = () => {
    let filtered = [...invoices];

    // Date filtering
    if (dateFilter !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      if (dateFilter === 'day') {
        filtered = filtered.filter(inv => {
          const invDate = new Date(inv.created_at);
          return invDate >= today;
        });
      } else if (dateFilter === 'week') {
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        filtered = filtered.filter(inv => new Date(inv.created_at) >= weekAgo);
      } else if (dateFilter === 'month') {
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        filtered = filtered.filter(inv => new Date(inv.created_at) >= monthAgo);
      }
    }

    // Status filtering
    if (statusFilter !== 'all') {
      filtered = filtered.filter(inv => inv.status === statusFilter);
    }

    setFilteredInvoices(filtered);
  };

  const handleConvertToReceipt = async () => {
    if (!selectedPaymentMethod) {
      alert('Please select a payment method');
      return;
    }

    setConverting(true);

    try {
      // Same authoritative inventory workflow used by Create Receipt.
      const { receipt } = await processReceipt({
        enterprise,
        items: selectedInvoice.items,
        paymentMethod: selectedPaymentMethod,
        customer: {
          id: selectedInvoice.customer_id || null,
          name: selectedInvoice.customer_name,
          phone: selectedInvoice.customer_phone
        },
        totals: {
          subtotal: selectedInvoice.subtotal,
          tax: selectedInvoice.tax,
          discount: selectedInvoice.discount,
          total_amount: selectedInvoice.total_amount
        },
        invoice: selectedInvoice
      });

      await loadInvoices();

      alert(`✓ Invoice converted to Receipt #${receipt.receipt_number}`);
      setShowConvertDialog(false);
      setSelectedPaymentMethod(null);
      setSelectedInvoice(null);
    } catch (error) {
      if (error?.name === 'InsufficientStockError') {
        alert(`Cannot convert invoice.\n\n${error.message}`);
        return;
      }
      console.error('Conversion error:', error);
      alert('Failed to convert invoice. Please try again.');
    } finally {
      setConverting(false);
    }
  };

  const handleCancelInvoice = async (invoice) => {
    if (!confirm(`Cancel invoice ${invoice.invoice_number}?`)) return;

    try {
      await db.invoices.update(invoice.id, {
        status: 'cancelled',
        updated_at: new Date(),
        version: invoice.version + 1
      });

      await supabase
        .from('invoices')
        .update({ status: 'cancelled' })
        .eq('id', invoice.id);

      await loadInvoices();
      if (selectedInvoice?.id === invoice.id) {
        setSelectedInvoice(null);
      }
    } catch (error) {
      console.error('Cancel error:', error);
      alert('Failed to cancel invoice');
    }
  };

  const handleResendWhatsApp = async (invoice) => {
    const message = formatInvoiceMessage(invoice, enterprise);
    await sendWhatsAppMessage(invoice.customer_phone, message);
  };

  const getStatusColor = (status) => {
    if (status === 'sent') return 'bg-blue-100 text-blue-700';
    if (status === 'confirmed') return 'bg-green-100 text-green-700';
    if (status === 'cancelled') return 'bg-red-100 text-red-700';
    if (status === 'expired') return 'bg-orange-100 text-orange-700';
    return 'bg-muted text-muted-foreground';
  };

  const getStatusText = (status) => {
    const statusMap = {
      'sent': 'Pending',
      'confirmed': 'Converted to Receipt',
      'cancelled': 'Cancelled',
      'expired': 'Expired',
      'draft': 'Draft'
    };
    return statusMap[status] || status;
  };

  const pendingInvoices = invoices.filter(i => i.status === 'sent');
  const convertedInvoices = invoices.filter(i => i.status === 'confirmed');
  const totalPendingAmount = pendingInvoices.reduce((sum, i) => sum + i.total_amount, 0);

  // Convert Dialog
  if (showConvertDialog && selectedInvoice) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-card rounded-2xl shadow-xl p-8 max-w-md w-full">
          <h2 className="text-2xl font-bold text-foreground mb-4">Convert to Receipt</h2>
          <p className="text-muted-foreground mb-6">
            Select the payment method used by the customer:
          </p>

          <div className="space-y-3 mb-6">
            {enterprise?.payment_methods_details?.map((method, index) => (
              <button
                key={index}
                onClick={() => setSelectedPaymentMethod(method)}
                className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
                  selectedPaymentMethod?.provider === method.provider
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">
                    {method.type === 'cash' && '💵'}
                    {method.type === 'ecocash' && '📱'}
                    {method.type === 'bank' && '🏦'}
                    {method.type === 'onemoney' && '📱'}
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">{method.provider}</p>
                    <p className="text-sm text-muted-foreground">{method.account || 'In person'}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 mb-6">
            <p className="text-sm text-yellow-800">
              ⚠️ This will deduct stock and mark the invoice as confirmed. This cannot be undone.
            </p>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={handleConvertToReceipt}
              disabled={!selectedPaymentMethod || converting}
              className="flex-1 bg-green-500 hover:bg-green-600"
            >
              {converting ? 'Converting...' : 'Confirm Conversion'}
            </Button>
            <Button
              onClick={() => {
                setShowConvertDialog(false);
                setSelectedPaymentMethod(null);
              }}
              variant="outline"
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Invoice Details View
  if (selectedInvoice) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <button
              onClick={() => setSelectedInvoice(null)}
              className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors"
            >
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <h1 className="text-2xl font-bold text-foreground">Invoice Details</h1>
          </div>

          <Card className="mb-4">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-primary">{selectedInvoice.invoice_number}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    {new Date(selectedInvoice.created_at).toLocaleDateString()} at{' '}
                    {new Date(selectedInvoice.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(selectedInvoice.status)}`}>
                  {getStatusText(selectedInvoice.status)}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Customer</p>
                <p className="font-semibold text-foreground">{selectedInvoice.customer_name}</p>
                <p className="text-sm text-muted-foreground">{formatPhoneDisplay(selectedInvoice.customer_phone)}</p>
              </div>

              <div>
                <p className="text-sm text-muted-foreground mb-2">Items</p>
                <div className="space-y-2">
                  {selectedInvoice.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between py-2 border-b border-border">
                      <div>
                        <p className="font-medium text-foreground">{item.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {item.qty} x {formatCurrency(item.price)}
                        </p>
                      </div>
                      <p className="font-semibold text-foreground">{formatCurrency(item.subtotal)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-foreground">{formatCurrency(selectedInvoice.subtotal)}</span>
                </div>
                {selectedInvoice.tax > 0 && (
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Tax</span>
                    <span className="text-foreground">{formatCurrency(selectedInvoice.tax)}</span>
                  </div>
                )}
                {selectedInvoice.discount > 0 && (
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Discount</span>
                    <span className="text-foreground">-{formatCurrency(selectedInvoice.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 text-lg font-bold border-t border-border mt-2 pt-2">
                  <span className="text-foreground">Total</span>
                  <span className="text-primary">{formatCurrency(selectedInvoice.total_amount)}</span>
                </div>
              </div>

              {selectedInvoice.notes && (
                <div className="pt-4 border-t border-border">
                  <p className="text-sm text-muted-foreground">Notes</p>
                  <p className="text-foreground">{selectedInvoice.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-3">
            {selectedInvoice.status === 'sent' && (
              <Button
                onClick={() => setShowConvertDialog(true)}
                className="w-full bg-secondary hover:bg-secondary/90"
              >
                Convert to Receipt
              </Button>
            )}

            <Button
              onClick={() => handleResendWhatsApp(selectedInvoice)}
              variant="outline"
              className="w-full"
            >
              📱 Send via WhatsApp
            </Button>

            {selectedInvoice.status === 'sent' && (
              <Button
                onClick={() => handleCancelInvoice(selectedInvoice)}
                variant="destructive"
                className="w-full"
              >
                Cancel Invoice
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Main Invoice List View
  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors"
            >
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <h1 className="text-2xl font-bold text-foreground">Invoices</h1>
          </div>
          <Button
            onClick={() => navigate('/invoices/new')}
            className="bg-secondary hover:bg-secondary/90"
          >
            <Plus className="mr-2 h-4 w-4" />
            New Invoice
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Invoices</p>
                  <p className="text-2xl font-bold text-foreground">{invoices.length}</p>
                </div>
                <FileText className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Pending</p>
                  <p className="text-2xl font-bold text-foreground">{pendingInvoices.length}</p>
                </div>
                <Calendar className="h-8 w-8 text-yellow-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Pending Amount</p>
                  <p className="text-2xl font-bold text-foreground">{formatCurrency(totalPendingAmount)}</p>
                </div>
                <DollarSign className="h-8 w-8 text-secondary" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-4 py-2 border border-border rounded-lg bg-background text-foreground"
          >
            <option value="all">All Time</option>
            <option value="day">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-border rounded-lg bg-background text-foreground"
          >
            <option value="all">All Status</option>
            <option value="sent">Pending</option>
            <option value="confirmed">Converted</option>
            <option value="cancelled">Cancelled</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        {/* Invoice Cards */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground mt-4">Loading invoices...</p>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No invoices found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredInvoices.map((invoice) => (
              <Card
                key={invoice.id}
                className="cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setSelectedInvoice(invoice)}
              >
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg text-primary">{invoice.invoice_number}</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {new Date(invoice.created_at).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(invoice.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}>
                      {getStatusText(invoice.status)}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div>
                      <p className="text-sm text-muted-foreground">Customer</p>
                      <p className="font-semibold text-foreground">{invoice.customer_name}</p>
                      <p className="text-xs text-muted-foreground">{formatPhoneDisplay(invoice.customer_phone)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Items</p>
                      <p className="text-sm text-foreground">
                        {invoice.items.length} {invoice.items.length === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-border">
                      <p className="text-sm text-muted-foreground">Total Amount</p>
                      <p className="text-xl font-bold text-primary">{formatCurrency(invoice.total_amount)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoiceList;
