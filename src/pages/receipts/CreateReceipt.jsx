import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import db from '@/services/db';
import { processReceipt } from '@/services/receiptService';
import { normalizePhone } from '@/utils/phoneUtils';
import { formatCurrency } from '@/utils/currencyUtils';
import { formatReceiptMessage, sendWhatsAppMessage } from '@/utils/messageFormatter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, Plus, Minus, Trash2, Send, Home, FileText, Users, Printer, Share2 } from 'lucide-react';
import CustomerSelectorDialog from '@/components/CustomerSelectorDialog';
import ReceiptDocument from '@/components/ReceiptDocument';

const CreateReceipt = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const { toast } = useToast();
  const receiptRef = useRef(null);
  
  const [products, setProducts] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [cart, setCart] = useState({});
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [createdReceipt, setCreatedReceipt] = useState(null);
  const [showCustomerSelector, setShowCustomerSelector] = useState(false);

  useEffect(() => {
    loadProducts();
  }, [enterprise]);

  const loadProducts = async () => {
    try {
      if (!enterprise) return;
      const allProducts = await db.products
        .where('enterprise_id')
        .equals(enterprise.id)
        .filter(p => p.is_active && p.stock_quantity > 0)
        .toArray();
      setProducts(allProducts);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const handleProductTap = (product) => {
    setCart(prev => ({
      ...prev,
      [product.id]: {
        ...product,
        qty: (prev[product.id]?.qty || 0) + 1
      }
    }));
  };

  const updateCartQuantity = (productId, newQty) => {
    if (newQty <= 0) {
      const newCart = { ...cart };
      delete newCart[productId];
      setCart(newCart);
    } else {
      setCart(prev => ({
        ...prev,
        [productId]: {
          ...prev[productId],
          qty: newQty
        }
      }));
    }
  };

  const removeFromCart = (productId) => {
    const newCart = { ...cart };
    delete newCart[productId];
    setCart(newCart);
  };

  const calculateTotal = () => {
    return Object.values(cart).reduce((sum, item) => sum + (item.price * item.qty), 0);
  };

  const getCartItems = () => {
    return Object.values(cart);
  };

  const handleGenerateReceipt = async () => {
    try {
      setLoading(true);

      const cartItems = getCartItems();
      if (cartItems.length === 0) {
        toast({
          title: "Error",
          description: "Please add at least one item",
          variant: "destructive"
        });
        return;
      }

      // Validate payment method
      if (!selectedPaymentMethod) {
        toast({
          title: "Error",
          description: "Please select a payment method",
          variant: "destructive"
        });
        return;
      }

      const normalizedCustomerPhone = customerPhone ? normalizePhone(customerPhone) : null;
      if (customerPhone && !normalizedCustomerPhone) {
        toast({
          title: "Error",
          description: "Invalid phone number format. Use 7XXXXXXXX",
          variant: "destructive"
        });
        return;
      }

      const total = calculateTotal();
      const receiptItems = cartItems.map(item => ({
        product_id: item.id,
        name: item.name,
        qty: item.qty,
        price: item.price,
        subtotal: item.price * item.qty
      }));

      // Single authoritative inventory workflow (shared with invoice conversion).
      const { receipt } = await processReceipt({
        enterprise,
        items: receiptItems,
        paymentMethod: selectedPaymentMethod,
        customer: {
          name: customerName || null,
          phone: normalizedCustomerPhone
        },
        totals: { subtotal: total, tax: 0, discount: 0, total_amount: total }
      });

      setCreatedReceipt(receipt);
      setShowSuccess(true);

      toast({
        title: "Success",
        description: "Receipt generated successfully"
      });
    } catch (error) {
      if (error?.name === 'InsufficientStockError') {
        toast({
          title: "Cannot create receipt",
          description: error.message,
          variant: "destructive"
        });
        return;
      }

      console.error('Error creating receipt:', error);
      toast({
        title: "Error",
        description: "Failed to generate receipt",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSendWhatsApp = () => {
    if (!createdReceipt) return;
    const message = formatReceiptMessage(createdReceipt, enterprise);
    const phone = createdReceipt.customer_phone || '';
    sendWhatsAppMessage(phone, message);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (!createdReceipt) return;
    const message = formatReceiptMessage(createdReceipt, enterprise);
    if (navigator.share) {
      try {
        await navigator.share({ title: `Receipt ${createdReceipt.receipt_number}`, text: message });
      } catch (_) {}
    } else {
      await navigator.clipboard.writeText(message);
      toast({ title: 'Copied', description: 'Receipt text copied to clipboard.' });
    }
  };

  const handleNewReceipt = () => {
    setShowSuccess(false);
    setCreatedReceipt(null);
    setCustomerName('');
    setCustomerPhone('');
    setCart({});
    setSelectedPaymentMethod(null);
    loadProducts();
  };

  const handleSelectCustomer = (customer) => {
    setCustomerName(customer.name || '');
    setCustomerPhone(customer.phone_number || '');
  };

  if (showSuccess && createdReceipt) {
    return (
      <div className="min-h-screen bg-gray-100 py-6 px-4">
        <div className="max-w-sm mx-auto space-y-4">

          {/* Action buttons — hidden when printing */}
          <div className="print:hidden flex flex-col gap-3">
            {/* WhatsApp */}
            <Button
              onClick={handleSendWhatsApp}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 text-base"
              size="lg"
            >
              <Send className="mr-2 h-5 w-5" />
              Send via WhatsApp
            </Button>

            <div className="grid grid-cols-2 gap-3">
              {/* Print */}
              <Button
                onClick={handlePrint}
                variant="outline"
                className="w-full font-semibold py-3"
                size="lg"
              >
                <Printer className="mr-2 h-4 w-4" />
                Print
              </Button>

              {/* Share / Copy */}
              <Button
                onClick={handleShare}
                variant="outline"
                className="w-full font-semibold py-3"
                size="lg"
              >
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={handleNewReceipt}
                variant="outline"
                className="w-full"
              >
                <FileText className="mr-2 h-4 w-4" />
                New Receipt
              </Button>
              <Button
                onClick={() => navigate('/dashboard')}
                variant="ghost"
                className="w-full"
              >
                <Home className="mr-2 h-4 w-4" />
                Dashboard
              </Button>
            </div>
          </div>

          {/* The receipt document itself */}
          <ReceiptDocument ref={receiptRef} receipt={createdReceipt} enterprise={enterprise} />

        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors mb-4"
        >
          <ChevronLeft className="h-6 w-6 stroke-[3]" />
        </button>

        <Card className="p-6 space-y-6">
          {/* Business Info */}
          <div className="border-b pb-4">
            <h1 className="text-2xl font-bold text-foreground">{enterprise?.business_name || 'Business Name'}</h1>
            {enterprise?.tagline && <p className="text-muted-foreground">{enterprise.tagline}</p>}
            {enterprise?.address && <p className="text-sm text-muted-foreground">{enterprise.address}</p>}
          </div>

          {/* Customer */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Customer</h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowCustomerSelector(true)}
                className="gap-2"
              >
                <Users className="h-4 w-4" />
                Choose from List
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="customerName">Customer Name (optional)</Label>
                <Input
                  id="customerName"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter customer name"
                />
              </div>
              <div>
                <Label htmlFor="customerPhone">Phone (optional)</Label>
                <Input
                  id="customerPhone"
                  type="text"
                  inputMode="numeric"
                  value={customerPhone}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, '');
                    setCustomerPhone(value.slice(0, 9));
                  }}
                  maxLength={9}
                  placeholder="7XXXXXXXX"
                />
              </div>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Select Items (Tap to Add)</h2>
            <div className="space-y-2">
              {products.map(product => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors active:scale-[0.98]"
                  onClick={() => handleProductTap(product)}
                >
                  {/* Product image thumbnail */}
                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 flex items-center justify-center">
                    {product.image_url
                      ? <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                      : <span className="text-2xl">📦</span>
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-foreground truncate">{product.name}</h3>
                    <div className="flex items-center gap-3 mt-0.5">
                      <p className="text-sm text-muted-foreground">Stock: {product.stock_quantity}</p>
                      {cart[product.id] && (
                        <span className="text-sm font-semibold text-secondary">
                          In cart: {cart[product.id].qty}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right ml-2">
                    <p className="text-lg font-bold text-primary">{formatCurrency(product.price)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cart */}
          {getCartItems().length > 0 && (
            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-semibold text-foreground">Cart</h2>
              <div className="space-y-3">
                {getCartItems().map(item => (
                  <div key={item.id} className="flex items-center justify-between gap-4 p-3 bg-muted/50 rounded-lg">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{item.name}</p>
                      <p className="text-sm text-muted-foreground">{formatCurrency(item.price)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateCartQuantity(item.id, item.qty - 1)}
                      >
                        <Minus className="w-3 h-3" />
                      </Button>
                      <span className="w-8 text-center font-semibold text-foreground">{item.qty}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateCartQuantity(item.id, item.qty + 1)}
                      >
                        <Plus className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeFromCart(item.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-foreground">{formatCurrency(item.price * item.qty)}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="pt-4 border-t">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold text-foreground">Total</span>
                  <span className="text-2xl font-bold text-primary">{formatCurrency(calculateTotal())}</span>
                </div>
              </div>
            </Card>
          )}

          {/* Payment Method */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Payment</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {enterprise?.payment_methods_details?.map((method, index) => (
                method.enabled && (
                  <button
                    key={index}
                    onClick={() => setSelectedPaymentMethod({
                      type: method.type,
                      provider: method.provider,
                      account: method.account || ''
                    })}
                    className={`p-4 border-2 rounded-lg transition-all ${
                      selectedPaymentMethod?.type === method.type && selectedPaymentMethod?.provider === method.provider
                        ? 'border-primary bg-primary/10'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <div className="text-2xl mb-1">
                      {method.type === 'cash' && '💵'}
                      {method.type === 'ecocash' && '📱'}
                      {method.type === 'bank' && '🏦'}
                      {method.type === 'one_money' && '💳'}
                    </div>
                    <div className="text-sm font-medium text-foreground">{method.provider}</div>
                    {method.account && <div className="text-xs text-muted-foreground">{method.account}</div>}
                  </button>
                )
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <Button
            onClick={handleGenerateReceipt}
            disabled={loading || getCartItems().length === 0 || !selectedPaymentMethod}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
            size="lg"
          >
          {loading ? 'Generating...' : 'Generate Receipt'}
          </Button>
        </Card>

        <CustomerSelectorDialog
          open={showCustomerSelector}
          onOpenChange={setShowCustomerSelector}
          onSelectCustomer={handleSelectCustomer}
        />
      </div>
    </div>
  );
};

export default CreateReceipt;
