import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import logo from '@/assets/logo.png';

const categories = [
  'Construction & Building',
  'Plumbing & Electrical',
  'Transport & Logistics',
  'Clothing & Fashion',
  'Beauty & Personal Care',
  'Food & Catering',
  'Agriculture & Farming',
  'Retail & Wholesale',
  'Technology & IT Services',
  'Manufacturing',
  'Repairs & Maintenance',
  'Automobile & Mechanics',
  'Health & Wellness',
  'Events & Entertainment',
  'Freelancing & Design',
  'Education & Training',
  'Solopreneur',
  'Church'
];

const schema = z.object({
  business_name: z.string().min(2, 'Business name must be at least 2 characters'),
  tagline: z.string().optional(),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  category: z.string().min(1, 'Please select a category')
});

const PaymentSetup = () => {
  const navigate = useNavigate();
  const { enterprise, refreshEnterprise } = useAuth();
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(enterprise?.category || '');

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      business_name: enterprise?.business_name || '',
      tagline: enterprise?.tagline || '',
      address: enterprise?.address || '',
      category: enterprise?.category || ''
    }
  });

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setValue('category', category, { shouldValidate: true });
  };

  const onSubmit = async (data) => {
    if (!enterprise?.id) {
      console.error('Enterprise not loaded yet');
      return;
    }
    
    setLoading(true);
    try {
      const { error } = await supabase
        .from('enterprises')
        .update({
          business_name: data.business_name,
          tagline: data.tagline,
          address: data.address,
          category: data.category,
          updated_at: new Date().toISOString()
        })
        .eq('id', enterprise.id);

      if (error) throw error;

      await db.enterprises.put({
        id: enterprise.id,
        phone_number: enterprise.phone_number,
        business_name: data.business_name,
        tagline: data.tagline,
        address: data.address,
        category: data.category,
        payment_methods_details: enterprise.payment_methods_details || [],
        theme_color: enterprise.theme_color || '#3B82F6',
        created_at: enterprise.created_at || new Date(),
        updated_at: new Date()
      });

      await refreshEnterprise();
      navigate('/onboarding/payment');
    } catch (error) {
      console.error('Error saving business details:', error);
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
            <p className="text-sm opacity-90">Step 1 of 3: Business Details</p>
          </div>
        </div>
      </header>
      
      <main className="flex-1 px-4 py-6">
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto space-y-6">
          <div className="bg-card rounded-xl p-6 shadow-md space-y-4">
            <div>
              <Label htmlFor="business_name" className="text-foreground">Business Name *</Label>
              <Input
                id="business_name"
                {...register('business_name')}
                className="mt-1"
                placeholder="e.g. John's Hardware Store"
              />
              {errors.business_name && (
                <p className="text-destructive text-sm mt-1">{errors.business_name.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="tagline" className="text-foreground">Business Tagline (Optional)</Label>
              <Input
                id="tagline"
                {...register('tagline')}
                className="mt-1"
                placeholder="e.g. Quality tools for every job"
              />
            </div>

            <div>
              <Label htmlFor="address" className="text-foreground">Business Address *</Label>
              <Textarea
                id="address"
                {...register('address')}
                className="mt-1"
                placeholder="e.g. 123 Main Street, Harare"
                rows={3}
              />
              {errors.address && (
                <p className="text-destructive text-sm mt-1">{errors.address.message}</p>
              )}
            </div>

            <div>
              <Label className="text-foreground mb-2 block">Business Category *</Label>
              <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleCategorySelect(category)}
                    className={`p-3 rounded-lg border-2 text-sm transition-all ${
                      selectedCategory === category
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:border-primary/50'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <input type="hidden" {...register('category')} />
              {errors.category && (
                <p className="text-destructive text-sm mt-1">{errors.category.message}</p>
              )}
            </div>
          </div>

          <Button 
            type="submit" 
            disabled={loading} 
            className="w-full py-6 text-lg"
          >
            {loading ? 'Saving...' : 'Continue to Payment Methods →'}
          </Button>
        </form>
      </main>
    </div>
  );
};

export default PaymentSetup;
