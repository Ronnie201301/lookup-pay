import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { normalizePhone } from '@/utils/phoneUtils';
import db from '@/services/db';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import logo from '@/assets/logo.png';
import { X, Plus } from 'lucide-react';

const paymentOptions = [
  { type: 'cash', label: 'Cash', requiresAccount: false },
  { type: 'ecocash', label: 'EcoCash', requiresAccount: true },
  { type: 'onemoney', label: 'OneMoney', requiresAccount: true },
  { type: 'bank', label: 'Bank Transfer', requiresAccount: true }
];

const PaymentMethodSetup = () => {
  const navigate = useNavigate();
  const { enterprise, refreshEnterprise } = useAuth();
  const [loading, setLoading] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [showForm, setShowForm] = useState(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (enterprise?.payment_methods_details) {
      setPaymentMethods(enterprise.payment_methods_details);
    }
  }, [enterprise]);

  const handleAddMethod = (method) => {
    if (method.type === 'cash') {
      // Cash doesn't require account number
      const newMethod = {
        type: 'cash',
        provider: 'Cash',
        account: '',
        enabled: true
      };
      setPaymentMethods([...paymentMethods, newMethod]);
    } else {
      setShowForm(method);
      setAccountNumber('');
      setError('');
    }
  };

  const handleSaveMethod = () => {
    if (!accountNumber.trim()) {
      setError('Please enter account/phone number');
      return;
    }

    const newMethod = {
      type: showForm.type,
      provider: showForm.label,
      account: showForm.type === 'bank' ? accountNumber : normalizePhone(accountNumber),
      enabled: true
    };

    setPaymentMethods([...paymentMethods, newMethod]);
    setShowForm(null);
    setAccountNumber('');
    setError('');
  };

  const handleRemoveMethod = (index) => {
    setPaymentMethods(paymentMethods.filter((_, i) => i !== index));
  };

  const handleContinue = async () => {
    if (paymentMethods.length === 0) {
      setError('Please add at least one payment method');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('enterprises')
        .update({
          payment_methods_details: paymentMethods,
          updated_at: new Date().toISOString()
        })
        .eq('id', enterprise.id);

      if (error) throw error;

      await db.enterprises.update(enterprise.id, {
        payment_methods_details: paymentMethods,
        updated_at: new Date()
      });

      await refreshEnterprise();
      navigate('/onboarding/products');
    } catch (error) {
      console.error('Error saving payment methods:', error);
      setError('Failed to save. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="bg-primary text-primary-foreground py-6 px-4 shadow-lg">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <img src={logo} alt="LookUp Pay" className="h-12 w-12 object-contain rounded-lg" />
          <div>
            <h1 className="text-2xl font-bold">Setup Your Business</h1>
            <p className="text-sm opacity-90">Step 2 of 3: Payment Methods</p>
          </div>
        </div>
      </header>
      
      <main className="flex-1 px-4 py-6">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-card rounded-xl p-6 shadow-md space-y-4">
            <h2 className="text-lg font-semibold text-foreground">How will customers pay you?</h2>
            
            {paymentMethods.length > 0 && (
              <div className="space-y-2">
                {paymentMethods.map((method, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-secondary/10 rounded-lg border border-border"
                  >
                    <div>
                      <p className="font-medium text-foreground">{method.provider}</p>
                      {method.account && (
                        <p className="text-sm text-muted-foreground">{method.account}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMethod(index)}
                      className="text-destructive hover:text-destructive/80"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!showForm && (
              <div className="grid grid-cols-2 gap-3">
                {paymentOptions.map((option) => (
                  <button
                    key={option.type}
                    type="button"
                    onClick={() => handleAddMethod(option)}
                    disabled={paymentMethods.some(m => m.type === option.type)}
                    className="p-4 rounded-lg border-2 border-dashed border-border hover:border-primary bg-background text-foreground disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    <Plus className="h-5 w-5 mx-auto mb-1" />
                    <p className="text-sm font-medium">{option.label}</p>
                  </button>
                ))}
              </div>
            )}

            {showForm && (
              <div className="bg-secondary/5 p-4 rounded-lg border border-border space-y-3">
                <h3 className="font-medium text-foreground">Add {showForm.label}</h3>
                <div>
                  <Label htmlFor="account_number" className="text-foreground">
                    {showForm.type === 'bank' ? 'Account Number' : 'Phone Number'}
                  </Label>
                  <Input
                    id="account_number"
                    type={showForm.type === 'bank' ? 'text' : 'text'}
                    inputMode={showForm.type === 'bank' ? 'text' : 'numeric'}
                    value={accountNumber}
                    onChange={(e) => {
                      if (showForm.type === 'bank') {
                        setAccountNumber(e.target.value);
                      } else {
                        const value = e.target.value.replace(/\D/g, '');
                        setAccountNumber(value.slice(0, 9));
                      }
                    }}
                    maxLength={showForm.type === 'bank' ? undefined : 9}
                    placeholder={showForm.type === 'bank' ? 'e.g. 12345678' : '7XXXXXXXX'}
                    className="mt-1"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={handleSaveMethod}
                    className="flex-1"
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowForm(null);
                      setAccountNumber('');
                      setError('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {error && (
              <p className="text-destructive text-sm">{error}</p>
            )}
          </div>

          <Button 
            onClick={handleContinue}
            disabled={loading}
            className="w-full py-6 text-lg"
          >
            {loading ? 'Saving...' : 'Continue to Products →'}
          </Button>
        </div>
      </main>
    </div>
  );
};

export default PaymentMethodSetup;
