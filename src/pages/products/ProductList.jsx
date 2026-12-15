import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import db from '@/services/db';
import { queryOptimizer } from '@/services/queryOptimizer';
import { v4 as uuidv4 } from 'uuid';
import { formatCurrency } from '@/utils/currencyUtils';
import { uploadProductImage, deleteProductImage } from '@/services/imageService';
import ImagePicker from '@/components/ImagePicker';
import { ChevronLeft, Plus, Edit2, Package, Clock, Loader2 } from 'lucide-react';
import { useCurrency } from '@/hooks/useCurrency';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import logo from '@/assets/logo.png';

const PRODUCT_CATEGORIES = [
  'All', 'Food & Drinks', 'Electronics', 'Clothing', 'Hardware',
  'Household', 'Beauty', 'Stationery', 'Agriculture', 'Medicine', 'Other',
];

const ProductList = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // ── Add modal state ──────────────────────────────────────────────
  const emptyForm = { name: '', price: '', stock_quantity: '', description: '', category: '' };
  const [addForm, setAddForm] = useState(emptyForm);
  const [addErrors, setAddErrors] = useState({});
  const [addImageFile, setAddImageFile] = useState(null);
  const [addImagePreview, setAddImagePreview] = useState('');
  const [addSaving, setAddSaving] = useState(false);

  // ── Edit state ───────────────────────────────────────────────────
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImagePreview, setEditImagePreview] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [restockQty, setRestockQty] = useState({});
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => { loadProducts(); }, [enterprise]);

  const loadProducts = async () => {
    try {
      if (!enterprise) return;
      const all = await db.products
        .where('enterprise_id').equals(enterprise.id).toArray();
      setProducts(all.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)));
    } catch (err) {
      console.error('Error loading products:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStockColor = (qty, threshold = 5) => {
    if (qty === 0)              return 'bg-gray-100 text-gray-600';
    if (qty <= threshold)       return 'bg-red-100 text-red-600';
    if (qty <= threshold * 2)   return 'bg-orange-100 text-orange-600';
    return 'bg-green-100 text-green-700';
  };

  const formatDT = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  // ── ADD ──────────────────────────────────────────────────────────
  const validateAddForm = () => {
    const errs = {};
    if (!addForm.name.trim())                       errs.name  = 'Product name is required';
    if (!addForm.price || +addForm.price <= 0)      errs.price = 'Enter a valid price';
    if (addForm.stock_quantity === '' || +addForm.stock_quantity < 0)
      errs.stock_quantity = 'Enter a valid quantity';
    setAddErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveAdd = async () => {
    if (!validateAddForm()) return;
    setAddSaving(true);
    try {
      const productId = uuidv4();
      const now = new Date();

      // Upload image first if one was picked
      let image_url = null;
      if (addImageFile) {
        try {
          image_url = await uploadProductImage(addImageFile, enterprise.id, productId);
        } catch (imgErr) {
          console.warn('Image upload failed, saving without image:', imgErr.message);
        }
      }

      const product = {
        id: productId,
        enterprise_id: enterprise.id,
        name: addForm.name.trim(),
        description: addForm.description.trim() || null,
        category: addForm.category || null,
        price: parseFloat(addForm.price),
        stock_quantity: parseInt(addForm.stock_quantity),
        low_stock_threshold: 5,
        is_active: true,
        image_url,
        created_at: now,
        updated_at: now,
        version: 1,
      };

      await db.products.add(product);
      await db.sync_queue.add({
        table_name: 'products', record_id: productId,
        operation: 'create', data: product, created_at: now,
      });

      queryOptimizer.invalidate('products', enterprise.id);
      await loadProducts();
      setShowAddModal(false);
      setAddForm(emptyForm);
      setAddImageFile(null);
      setAddImagePreview('');
      setAddErrors({});
    } catch (err) {
      console.error('Error saving product:', err);
      setAddErrors({ submit: 'Failed to save product. Please try again.' });
    } finally {
      setAddSaving(false);
    }
  };

  // ── RESTOCK ──────────────────────────────────────────────────────
  const handleRestock = async (product, qty) => {
    const addQty = parseInt(qty);
    if (!addQty || addQty <= 0) return;
    const updated = {
      ...product,
      stock_quantity: (product.stock_quantity || 0) + addQty,
      updated_at: new Date(),
      version: (product.version || 1) + 1,
    };
    await db.products.put(updated);
    await db.sync_queue.add({
      table_name: 'products', record_id: product.id,
      operation: 'update',
      data: { id: product.id, stock_quantity: updated.stock_quantity, version: updated.version },
      created_at: new Date(),
    });
    queryOptimizer.invalidate('products', enterprise.id);
    loadProducts();
  };

  // ── EDIT ─────────────────────────────────────────────────────────
  const startEdit = (product) => {
    setEditingProduct({ ...product });
    setEditImageFile(null);
    setEditImagePreview(product.image_url || '');
  };

  const cancelEdit = () => {
    setEditingProduct(null);
    setEditImageFile(null);
    setEditImagePreview('');
  };

  const handleSaveEdit = async () => {
    if (!editingProduct.name?.trim() || !editingProduct.price || editingProduct.stock_quantity === '') {
      alert('Please fill all required fields');
      return;
    }
    setEditSaving(true);
    try {
      let image_url = editingProduct.image_url || null;

      // Upload new image if one was chosen
      if (editImageFile) {
        try {
          image_url = await uploadProductImage(editImageFile, enterprise.id, editingProduct.id);
        } catch (imgErr) {
          console.warn('Image upload failed:', imgErr.message);
        }
      }

      // If image was removed
      if (!editImagePreview && editingProduct.image_url) {
        await deleteProductImage(enterprise.id, editingProduct.id);
        image_url = null;
      }

      const updated = {
        ...editingProduct,
        name: editingProduct.name.trim(),
        price: parseFloat(editingProduct.price),
        stock_quantity: parseInt(editingProduct.stock_quantity),
        image_url,
        updated_at: new Date(),
        version: (editingProduct.version || 1) + 1,
      };

      await db.products.put(updated);
      await db.sync_queue.add({
        table_name: 'products', record_id: updated.id,
        operation: 'update', data: updated, created_at: new Date(),
      });

      queryOptimizer.invalidate('products', enterprise.id);
      await loadProducts();
      cancelEdit();
    } catch (err) {
      console.error('Error updating product:', err);
      alert('Failed to update product');
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">

      {/* ── Header ── */}
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center justify-center h-10 w-10 rounded-md bg-white border border-border hover:bg-gray-50 transition-colors"
            >
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <img src={logo} alt="Logo" className="h-10 w-10 rounded" />
            <div>
              <h1 className="text-xl font-bold text-foreground">Products</h1>
              <p className="text-sm text-muted-foreground">Manage your inventory</p>
            </div>
          </div>
          <Button
            onClick={() => { setShowAddModal(true); setAddErrors({}); }}
            className="bg-secondary hover:bg-secondary/90 text-secondary-foreground"
          >
            <Plus className="h-4 w-4 mr-2" /> Add Product
          </Button>
        </div>
      </header>

      {/* ── Add Product Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Add Product</h2>
                <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
              </div>

              {/* Image picker — centred at top */}
              <div className="flex flex-col items-center gap-1">
                <ImagePicker
                  size="lg"
                  value={addImagePreview}
                  onChange={(file, preview) => { setAddImageFile(file); setAddImagePreview(preview); }}
                  onRemove={() => { setAddImageFile(null); setAddImagePreview(''); }}
                />
                <p className="text-xs text-muted-foreground">Tap to add product photo (optional)</p>
              </div>

              {/* Name */}
              <div>
                <Label>Product Name *</Label>
                <Input
                  value={addForm.name}
                  onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Hammer"
                  className={addErrors.name ? 'border-red-400' : ''}
                />
                {addErrors.name && <p className="text-xs text-red-500 mt-1">{addErrors.name}</p>}
              </div>

              {/* Description */}
              <div>
                <Label>Description (optional)</Label>
                <Input
                  value={addForm.description}
                  onChange={e => setAddForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Short description"
                />
              </div>

              {/* Category */}
              <div>
                <Label>Category (optional)</Label>
                <select value={addForm.category}
                  onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full mt-1 p-2 border border-border rounded-md bg-background text-foreground">
                  <option value="">— No category —</option>
                  {PRODUCT_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Price + Stock */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Price ($) *</Label>
                  <Input
                    type="number" step="0.01" min="0"
                    value={addForm.price}
                    onChange={e => setAddForm(f => ({ ...f, price: e.target.value }))}
                    placeholder="0.00"
                    className={addErrors.price ? 'border-red-400' : ''}
                  />
                  {addErrors.price && <p className="text-xs text-red-500 mt-1">{addErrors.price}</p>}
                </div>
                <div>
                  <Label>Stock Qty *</Label>
                  <Input
                    type="number" min="0"
                    value={addForm.stock_quantity}
                    onChange={e => setAddForm(f => ({ ...f, stock_quantity: e.target.value }))}
                    placeholder="0"
                    className={addErrors.stock_quantity ? 'border-red-400' : ''}
                  />
                  {addErrors.stock_quantity && <p className="text-xs text-red-500 mt-1">{addErrors.stock_quantity}</p>}
                </div>
              </div>

              {addErrors.submit && <p className="text-sm text-red-500">{addErrors.submit}</p>}

              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setShowAddModal(false)} className="flex-1">Cancel</Button>
                <Button onClick={handleSaveAdd} disabled={addSaving} className="flex-1 bg-primary hover:bg-primary/90">
                  {addSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</> : 'Save Product'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Edit Product Modal ── */}
      {editingProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Edit Product</h2>
                <button onClick={cancelEdit} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
              </div>

              {/* Image picker */}
              <div className="flex flex-col items-center gap-1">
                <ImagePicker
                  size="lg"
                  value={editImagePreview}
                  onChange={(file, preview) => { setEditImageFile(file); setEditImagePreview(preview); }}
                  onRemove={() => { setEditImageFile(null); setEditImagePreview(''); }}
                />
                <p className="text-xs text-muted-foreground">Tap to change product photo</p>
              </div>

              {/* Name */}
              <div>
                <Label>Product Name *</Label>
                <Input
                  value={editingProduct.name}
                  onChange={e => setEditingProduct(p => ({ ...p, name: e.target.value }))}
                  placeholder="Product name"
                />
              </div>

              {/* Description */}
              <div>
                <Label>Description (optional)</Label>
                <Input
                  value={editingProduct.description || ''}
                  onChange={e => setEditingProduct(p => ({ ...p, description: e.target.value }))}
                  placeholder="Short description"
                />
              </div>

              {/* Category */}
              <div>
                <Label>Category (optional)</Label>
                <select value={editingProduct.category || ''}
                  onChange={e => setEditingProduct(p => ({ ...p, category: e.target.value }))}
                  className="w-full mt-1 p-2 border border-border rounded-md bg-background text-foreground">
                  <option value="">— No category —</option>
                  {PRODUCT_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Price + Stock */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Price ($) *</Label>
                  <Input
                    type="number" step="0.01" min="0"
                    value={editingProduct.price}
                    onChange={e => setEditingProduct(p => ({ ...p, price: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Stock Qty *</Label>
                  <Input
                    type="number" min="0"
                    value={editingProduct.stock_quantity}
                    onChange={e => setEditingProduct(p => ({ ...p, stock_quantity: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={cancelEdit} className="flex-1">Cancel</Button>
                <Button onClick={handleSaveEdit} disabled={editSaving} className="flex-1 bg-primary hover:bg-primary/90">
                  {editSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</> : 'Save Changes'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Products Grid ── */}
      <div className="container mx-auto px-4 py-6">

        {/* Category filter tabs */}
        {products.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
            {PRODUCT_CATEGORIES.map(cat => (
              <button key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}>
                {cat}
              </button>
            ))}
          </div>
        )}

        {loading && products.length === 0 ? (
          <div className="text-center py-16">
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground mt-4">Loading products…</p>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-16">
            <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No products yet</h3>
            <p className="text-muted-foreground mb-6">Add your first product to start selling</p>
            <Button onClick={() => setShowAddModal(true)} className="bg-primary hover:bg-primary/90">
              <Plus className="h-4 w-4 mr-2" /> Add First Product
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products
              .filter(p => categoryFilter === 'All' || p.category === categoryFilter)
              .map(product => (
              <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow group">
                {/* Product image */}
                <div className="relative aspect-square bg-gray-100 overflow-hidden">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-300">
                      <Package className="h-12 w-12" />
                    </div>
                  )}
                  {/* Edit button overlay */}
                  <button
                    onClick={() => startEdit(product)}
                    className="absolute top-2 right-2 bg-white/90 hover:bg-white shadow rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Edit2 className="h-3.5 w-3.5 text-gray-700" />
                  </button>
                  {/* Stock badge */}
                  <span className={`absolute bottom-2 left-2 text-xs font-semibold px-2 py-0.5 rounded-full ${getStockColor(product.stock_quantity, product.low_stock_threshold)}`}>
                    {product.stock_quantity === 0 ? 'Out of stock' : `${product.stock_quantity} left`}
                  </span>
                </div>

                <CardContent className="p-3">
                  <h3 className="font-semibold text-sm text-foreground truncate">{product.name}</h3>
                  {product.description && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{product.description}</p>
                  )}
                  {product.category && (
                    <span className="inline-block text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded mt-0.5">{product.category}</span>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-base font-bold text-primary">{formatCurrency(product.price)}</span>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{formatDT(product.updated_at).split(',')[0]}</span>
                    </div>
                  </div>
                  {/* Quick restock */}
                  <div className="flex items-center gap-1 mt-2">
                    <Input
                      type="number" min="1" placeholder="+qty"
                      value={restockQty[product.id] || ''}
                      onChange={e => setRestockQty(r => ({...r, [product.id]: e.target.value}))}
                      className="h-7 text-xs py-0 px-2 w-16"
                      onClick={e => e.stopPropagation()}
                    />
                    <button
                      onClick={e => { e.stopPropagation(); handleRestock(product, restockQty[product.id]); setRestockQty(r=>({...r,[product.id]:''})); }}
                      className="h-7 px-2 bg-green-100 hover:bg-green-200 text-green-700 rounded text-xs font-semibold transition-colors">
                      Restock
                    </button>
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

export default ProductList;
