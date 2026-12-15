import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { v4 as uuidv4 } from 'uuid';
import { uploadProductImage } from '@/services/imageService';
import ImagePicker from '@/components/ImagePicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import logo from '@/assets/logo.png';
import { X, Plus, Loader2, Package } from 'lucide-react';

const ProductSetup = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const [products, setProducts]       = useState([]);
  const [showForm, setShowForm]       = useState(false);
  const [formData, setFormData]       = useState({ name: '', price: '', stock_quantity: '10' });
  const [formImageFile, setFormImageFile]       = useState(null);
  const [formImagePreview, setFormImagePreview] = useState('');
  const [errors, setErrors]   = useState({});
  const [loading, setLoading] = useState(false);

  // ── Add a product to the in-memory list ─────────────────────────
  const handleAddProduct = () => {
    const errs = {};
    if (!formData.name.trim())                               errs.name  = 'Product name is required';
    if (!formData.price || parseFloat(formData.price) <= 0) errs.price = 'Valid price is required';
    if (!formData.stock_quantity || parseInt(formData.stock_quantity) < 0)
      errs.stock_quantity = 'Valid quantity is required';

    if (Object.keys(errs).length) { setErrors(errs); return; }

    setProducts(prev => [...prev, {
      id: uuidv4(),
      name: formData.name.trim(),
      price: parseFloat(formData.price),
      stock_quantity: parseInt(formData.stock_quantity),
      is_active: true,
      imageFile: formImageFile || null,
      imagePreview: formImagePreview || null,
    }]);

    setFormData({ name: '', price: '', stock_quantity: '10' });
    setFormImageFile(null);
    setFormImagePreview('');
    setShowForm(false);
    setErrors({});
  };

  const handleRemoveProduct = (index) =>
    setProducts(prev => prev.filter((_, i) => i !== index));

  // ── Save all products (upload images, persist, sync) ────────────
  const handleCompleteSetup = async () => {
    if (!products.length) { setErrors({ submit: 'Please add at least one product' }); return; }
    setLoading(true);

    try {
      const now = new Date();

      // Upload images in parallel, build final records
      const productsToSave = await Promise.all(
        products.map(async (p) => {
          let image_url = null;
          if (p.imageFile) {
            try { image_url = await uploadProductImage(p.imageFile, enterprise.id, p.id); }
            catch (e) { console.warn(`Image upload skipped for ${p.name}:`, e.message); }
          }
          const { imageFile, imagePreview, ...rest } = p;
          return {
            ...rest,
            enterprise_id: enterprise.id,
            description: '',
            low_stock_threshold: 5,
            sku: '',
            image_url,
            created_at: now.toISOString(),
            updated_at: now.toISOString(),
            version: 1,
          };
        })
      );

      // IndexedDB first
      const localProducts = productsToSave.map(p => ({
        ...p,
        created_at: new Date(p.created_at),
        updated_at: new Date(p.updated_at),
      }));
      await db.products.bulkPut(localProducts);

      for (const p of localProducts) {
        await db.sync_queue.add({
          table_name: 'products', record_id: p.id,
          operation: 'create', data: p, created_at: now,
        });
      }

      // Try Supabase (non-fatal if offline)
      try {
        const { error } = await supabase.from('products').insert(productsToSave);
        if (!error) {
          for (const p of localProducts)
            await db.sync_queue.filter(q => q.record_id === p.id).delete();
        }
      } catch (_) { console.log('Offline: products will sync later'); }

      navigate('/dashboard');
    } catch (err) {
      console.error('Error saving products:', err);
      setErrors({ submit: 'Failed to save products. Please try again.' });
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
            <p className="text-sm opacity-90">Step 3 of 3: Products</p>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-6">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-card rounded-xl p-6 shadow-md space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Add your products</h2>

            {/* ── Product list ── */}
            {products.length > 0 && (
              <div className="space-y-2">
                {products.map((product, index) => (
                  <div
                    key={product.id}
                    className="flex items-center gap-3 p-3 bg-secondary/10 rounded-lg border border-border"
                  >
                    {/* Thumbnail */}
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 flex items-center justify-center">
                      {product.imagePreview
                        ? <img src={product.imagePreview} alt={product.name} className="w-full h-full object-cover" />
                        : <Package className="h-6 w-6 text-gray-300" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{product.name}</p>
                      <p className="text-sm text-muted-foreground">
                        ${product.price.toFixed(2)} · Qty: {product.stock_quantity}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveProduct(index)}
                      className="text-destructive hover:text-destructive/80 flex-shrink-0"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* ── Add button ── */}
            {!showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="w-full p-4 rounded-lg border-2 border-dashed border-border hover:border-primary bg-background text-foreground transition-all"
              >
                <Plus className="h-5 w-5 mx-auto mb-1" />
                <p className="text-sm font-medium">Add Product</p>
              </button>
            )}

            {/* ── Inline add form ── */}
            {showForm && (
              <div className="bg-secondary/5 p-4 rounded-lg border border-border space-y-4">
                <h3 className="font-semibold text-foreground">New Product</h3>

                {/* Image picker */}
                <div className="flex flex-col items-center gap-1">
                  <ImagePicker
                    size="lg"
                    value={formImagePreview}
                    onChange={(file, preview) => { setFormImageFile(file); setFormImagePreview(preview); }}
                    onRemove={() => { setFormImageFile(null); setFormImagePreview(''); }}
                  />
                  <p className="text-xs text-muted-foreground">Tap to add photo (optional)</p>
                </div>

                {/* Name */}
                <div>
                  <Label htmlFor="name">Product Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={e => setFormData(f => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Hammer"
                    className={`mt-1 ${errors.name ? 'border-red-400' : ''}`}
                  />
                  {errors.name && <p className="text-destructive text-xs mt-1">{errors.name}</p>}
                </div>

                {/* Price + Stock */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="price">Price (USD) *</Label>
                    <Input
                      id="price" type="number" step="0.01" min="0"
                      value={formData.price}
                      onChange={e => setFormData(f => ({ ...f, price: e.target.value }))}
                      placeholder="0.00"
                      className={`mt-1 ${errors.price ? 'border-red-400' : ''}`}
                    />
                    {errors.price && <p className="text-destructive text-xs mt-1">{errors.price}</p>}
                  </div>
                  <div>
                    <Label htmlFor="stock_quantity">Quantity *</Label>
                    <Input
                      id="stock_quantity" type="number" min="0"
                      value={formData.stock_quantity}
                      onChange={e => setFormData(f => ({ ...f, stock_quantity: e.target.value }))}
                      placeholder="10"
                      className={`mt-1 ${errors.stock_quantity ? 'border-red-400' : ''}`}
                    />
                    {errors.stock_quantity && <p className="text-destructive text-xs mt-1">{errors.stock_quantity}</p>}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button type="button" onClick={handleAddProduct} className="flex-1">
                    Add Product
                  </Button>
                  <Button
                    type="button" variant="outline"
                    onClick={() => {
                      setShowForm(false);
                      setFormData({ name: '', price: '', stock_quantity: '10' });
                      setFormImageFile(null);
                      setFormImagePreview('');
                      setErrors({});
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {errors.submit && <p className="text-destructive text-sm">{errors.submit}</p>}
          </div>

          <Button
            onClick={handleCompleteSetup}
            disabled={loading || products.length === 0}
            className="w-full py-6 text-lg"
          >
            {loading
              ? <><Loader2 className="h-5 w-5 mr-2 animate-spin" /> Saving…</>
              : `Complete Setup ✓  (${products.length} product${products.length !== 1 ? 's' : ''})`
            }
          </Button>
        </div>
      </main>
    </div>
  );
};

export default ProductSetup;
