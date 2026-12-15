import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { queryOptimizer } from '@/services/queryOptimizer';
import { v4 as uuidv4 } from 'uuid';
import { normalizePhone } from '@/utils/phoneUtils';
import { formatCurrency } from '@/utils/currencyUtils';
import { generateInvoiceNumber } from '@/utils/numberGenerator';
import { formatInvoiceMessage, sendWhatsAppMessage } from '@/utils/messageFormatter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, Plus, Minus, Trash2, Send, Home, FileText, Users } from 'lucide-react';
import CustomerSelectorDialog from '@/components/CustomerSelectorDialog';

const CreateInvoice = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const { toast } = useToast();
  
  const [products, setProducts] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState(null);
  const [showCustomerSelector, setShowCustomerSelector] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadProducts();
    // Set default due date to 7 days from now
    const defaultDueDate = new Date();
    defaultDueDate.setDate(defaultDueDate.getDate() + 7);
    setDueDate(defaultDueDate.toISOString().split('T')[0]);
  }, [enterprise]);

  const loadProducts = async () => {
    try {
      if (!enterprise) return;
      const allProducts = await db.products
        .where('enterprise_id')
        .equals(enterprise.id)
        .filter(p => p.is_active)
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

  const handleGenerateInvoice = async () => {
    console.log('=== GENERATE INVOICE CLICKED ===', { cart, customerName, customerPhone, enterprise: enterprise?.id });
    
    // Validate all fields first
    const newErrors = {};
    if (!customerName.trim()) {
      newErrors.name = 'Customer name is required';
    }
    if (!customerPhone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (customerPhone.length < 9) {
      newErrors.phone = `Enter 9 digits (you entered ${customerPhone.length})`;
    } else {
      const testNormalized = normalizePhone(customerPhone);
      if (!testNormalized || !testNormalized.startsWith('+2637') || testNormalized.length !== 13) {
        newErrors.phone = 'Enter valid number starting with 7 (e.g. 771234567)';
      }
    }
    if (getCartItems().length === 0) {
      newErrors.cart = 'Add at least one product';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast({
        title: "Please fix errors",
        description: Object.values(newErrors).join('. '),
        variant: "destructive"
      });
      return;
    }

    setErrors({});

    try {
      setLoading(true);

      const normalizedPhone = normalizePhone(customerPhone);

      if (!enterprise || !enterprise.id) {
        toast({
          title: "Error",
          description: "Business data not loaded. Please go back to the dashboard and try again.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      let customer = await db.customers
        .where('[enterprise_id+phone_number]')
        .equals([enterprise.id, normalizedPhone])
        .first();

      if (!customer) {
        const customerId = uuidv4();
        const newCustomer = {
          id: customerId,
          enterprise_id: enterprise.id,
          phone_number: normalizedPhone,
          name: customerName,
          first_seen_at: new Date(),
          last_seen_at: new Date(),
          total_purchases_count: 0,
          total_purchases_amount: 0,
          version: 1,
          created_at: new Date(),
          updated_at: new Date()
        };
        await db.customers.add(newCustomer);
        await db.sync_queue.add({
          table_name: 'customers',
          record_id: customerId,
          operation: 'create',
          data: newCustomer,
          created_at: new Date()
        });

        // Try to sync to Supabase (but don't fail if offline)
        try {
          const { error } = await supabase.from('customers').insert(newCustomer);
          if (!error) {
            // Don’t rely on IndexedDB indexes here (upgrade may not have applied yet)
            await db.sync_queue.filter(q => q.record_id === customerId).delete();
          }
        } catch (error) {
          console.log('Offline mode: Customer will sync later');
        }
        
        customer = newCustomer;
      } else {
        await db.customers.update(customer.id, {
          name: customerName,
          last_seen_at: new Date(),
          updated_at: new Date(),
          version: customer.version + 1
        });
      }

      const invoiceNumber = await generateInvoiceNumber(enterprise.id);
      const total = calculateTotal();

      const invoiceItems = getCartItems().map(item => ({
        product_id: item.id,
        name: item.name,
        price: item.price,
        qty: item.qty,
        subtotal: item.price * item.qty
      }));

      const invoiceId = uuidv4();
      const invoice = {
        id: invoiceId,
        enterprise_id: enterprise.id,
        invoice_number: invoiceNumber,
        customer_id: customer.id,
        customer_name: customerName,
        customer_phone: normalizedPhone,
        items: invoiceItems,
        subtotal: total,
        tax: 0,
        discount: 0,
        total_amount: total,
        status: 'sent',
        due_date: dueDate ? new Date(dueDate) : null,
        version: 1,
        created_at: new Date(),
        updated_at: new Date()
      };

      await db.invoices.add(invoice);
      await db.sync_queue.add({
        table_name: 'invoices',
        record_id: invoiceId,
        operation: 'create',
        data: invoice,
        created_at: new Date()
      });

      // Try to sync to Supabase (but don't fail if offline)
      try {
        const { error: supabaseError } = await supabase
          .from('invoices')
          .insert({
            id: invoiceId,
            enterprise_id: enterprise.id,
            invoice_number: invoiceNumber,
            customer_id: customer.id,
            customer_name: customerName,
            customer_phone: normalizedPhone,
            items: invoiceItems,
            subtotal: total,
            tax: 0,
            discount: 0,
            total_amount: total,
            status: 'sent',
            due_date: dueDate || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });

        if (!supabaseError) {
          // Remove from sync queue if successful
          // Don’t rely on IndexedDB indexes here (upgrade may not have applied yet)
          await db.sync_queue.filter(q => q.record_id === invoiceId).delete();
        }
      } catch (error) {
        console.log('Offline mode: Invoice will sync later');
      }

      // Invalidate caches
      queryOptimizer.invalidate('invoices', enterprise.id);

      toast({
        title: "Success!",
        description: `Invoice ${invoiceNumber} created`,
      });

      setCreatedInvoice(invoice);
      setShowSuccess(true);
      setLoading(false);
    } catch (error) {
      console.error('Error creating invoice:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to create invoice",
        variant: "destructive"
      });
      setLoading(false);
    }
  };

  const handleSendWhatsApp = () => {
    if (createdInvoice && enterprise) {
      const message = formatInvoiceMessage(createdInvoice, enterprise);
      sendWhatsAppMessage(createdInvoice.customer_phone, message);
    }
  };

  const handleNewInvoice = () => {
    setShowSuccess(false);
    setCreatedInvoice(null);
    setCart({});
    setCustomerName('');
    setCustomerPhone('');
    const defaultDueDate = new Date();
    defaultDueDate.setDate(defaultDueDate.getDate() + 7);
    setDueDate(defaultDueDate.toISOString().split('T')[0]);
  };

  const handleSelectCustomer = (customer) => {
    setCustomerName(customer.name || '');
    // Strip +263 prefix since the input field already shows it
    const phone = customer.phone_number || '';
    const stripped = phone.replace(/^\+?263/, '');
    setCustomerPhone(stripped);
  };

  if (showSuccess && createdInvoice) {
    const paymentMethods = enterprise?.payment_methods_details || [];
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex flex-col">
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-8 text-center space-y-6 shadow-xl border-2">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-12 h-12 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-2">Invoice Created!</h2>
              <p className="text-muted-foreground text-lg">
                Invoice #{createdInvoice.invoice_number}
              </p>
            </div>

            <div className="bg-muted/50 rounded-lg p-6 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Customer:</span>
                <span className="font-semibold text-foreground">{createdInvoice.customer_name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Total Amount:</span>
                <span className="font-bold text-2xl text-primary">{formatCurrency(createdInvoice.total_amount)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Due Date:</span>
                <span className="font-semibold text-foreground">
                  {createdInvoice.due_date 
                    ? new Date(createdInvoice.due_date).toLocaleDateString()
                    : 'Not set'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Status:</span>
                <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm font-medium">
                  Pending
                </span>
              </div>
            </div>

            {paymentMethods.length > 0 && (
              <div className="bg-primary/5 rounded-lg p-4 space-y-2">
                <h3 className="font-semibold text-sm text-muted-foreground uppercase">Payment Methods Accepted</h3>
                <div className="space-y-1">
                  {paymentMethods.map((method, idx) => (
                    <div key={idx} className="text-sm">
                      <span className="font-medium text-foreground">{method.provider || method.type}</span>
                      {method.account && <span className="text-muted-foreground"> - {method.account}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <Button 
                onClick={handleSendWhatsApp}
                className="w-full"
                size="lg"
              >
                <Send className="mr-2 h-5 w-5" />
                Send via WhatsApp
              </Button>
              
              <Button 
                onClick={handleNewInvoice}
                variant="outline"
                className="w-full"
                size="lg"
              >
                <FileText className="mr-2 h-5 w-5" />
                Create New Invoice
              </Button>
              
              <Button 
                onClick={() => navigate('/dashboard')}
                variant="ghost"
                className="w-full"
              >
                <Home className="mr-2 h-4 w-4" />
                Back to Dashboard
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const cartItems = getCartItems();
  const total = calculateTotal();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      {/* Header */}
      <div className="bg-card border-b sticky top-0 z-10 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors"
          >
            <ChevronLeft className="h-6 w-6 stroke-[3]" />
          </button>
          
          <div className="text-center">
            <h1 className="text-xl font-bold text-foreground">Create Invoice</h1>
            {enterprise?.business_name && (
              <p className="text-sm text-muted-foreground">{enterprise.business_name}</p>
            )}
          </div>
          
          <div className="w-20" />
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-4 space-y-4">
        {/* Business Info */}
        {enterprise && (
          <Card className="p-4 bg-card/50">
            <h2 className="font-bold text-lg">{enterprise.business_name}</h2>
            {enterprise.tagline && <p className="text-sm text-muted-foreground">{enterprise.tagline}</p>}
            {enterprise.address && <p className="text-sm text-muted-foreground">{enterprise.address}</p>}
          </Card>
        )}

        {/* Customer Details */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Customer Details *</h3>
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
          <div className="space-y-3">
            <div>
              <Label>Customer Name *</Label>
              <Input
                placeholder="John Doe"
                value={customerName}
                onChange={(e) => { setCustomerName(e.target.value); setErrors(prev => ({...prev, name: undefined})); }}
                className={errors.name ? 'border-destructive' : ''}
              />
              {errors.name && <p className="text-sm text-destructive mt-1">{errors.name}</p>}
            </div>
            <div>
              <Label>Phone Number *</Label>
              <div className="flex gap-2">
                <div className="flex items-center px-3 bg-muted rounded-md border">
                  <span className="text-sm font-medium">+263</span>
                </div>
                <Input
                  id="customerPhone"
                  type="text"
                  inputMode="numeric"
                  placeholder="7XXXXXXXX"
                  value={customerPhone}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, '');
                    setCustomerPhone(value.slice(0, 9));
                    setErrors(prev => ({...prev, phone: undefined}));
                  }}
                  maxLength={9}
                  className={errors.phone ? 'border-destructive' : ''}
                />
              </div>
              {errors.phone && <p className="text-sm text-destructive mt-1">{errors.phone}</p>}
              <p className="text-xs text-muted-foreground mt-1">{customerPhone.length}/9 digits</p>
            </div>
            <div>
              <Label>Due Date</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Product Selection */}
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Select Products
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {products.map((product) => (
              <div
                key={product.id}
                onClick={() => handleProductTap(product)}
                className="flex items-center justify-between p-3 bg-muted/30 rounded-lg hover:bg-primary/10 cursor-pointer transition-colors border border-transparent hover:border-primary/20"
              >
                <div className="flex-1">
                  <h4 className="font-medium">{product.name}</h4>
                  <p className="text-sm text-muted-foreground">{formatCurrency(product.price)}</p>
                </div>
                {cart[product.id] && (
                  <div className="px-3 py-1 bg-primary text-primary-foreground rounded-full text-sm font-semibold">
                    {cart[product.id].qty}
                  </div>
                )}
              </div>
            ))}
            {products.length === 0 && (
              <p className="text-center py-8 text-muted-foreground">No products available</p>
            )}
          </div>
        </Card>

        {/* Cart Summary */}
        {cartItems.length > 0 && (
          <Card className="p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Invoice Items ({cartItems.length})
            </h3>
            <div className="space-y-2">
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(item.price)} × {item.qty}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => updateCartQuantity(item.id, item.qty - 1)}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center font-semibold text-sm">{item.qty}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => updateCartQuantity(item.id, item.qty + 1)}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      onClick={() => removeFromCart(item.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                    <span className="font-bold text-sm w-20 text-right">{formatCurrency(item.price * item.qty)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t flex justify-between items-center">
              <span className="font-bold">Total</span>
              <span className="text-xl font-bold text-primary">{formatCurrency(total)}</span>
            </div>
          </Card>
        )}

        {/* Generate Button */}
        <Button
          onClick={handleGenerateInvoice}
          disabled={loading || cartItems.length === 0}
          className="w-full"
          size="lg"
        >
          {loading ? 'Creating...' : 'Generate Invoice'}
        </Button>
      </div>

      <CustomerSelectorDialog
        open={showCustomerSelector}
        onOpenChange={setShowCustomerSelector}
        onSelectCustomer={handleSelectCustomer}
      />
    </div>
  );
};

export default CreateInvoice;
