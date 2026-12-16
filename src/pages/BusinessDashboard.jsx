import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { v4 as uuidv4 } from 'uuid';
import { uploadProductImage } from '@/services/imageService';
import ImagePicker from '@/components/ImagePicker';
import {
  Plus, Edit2, Eye, EyeOff, Trash2, Package, Loader2,
  Store, LogOut, Settings, Globe
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import logo from '@/assets/logo.png';

const CATEGORIES = [
  'Food & Drinks', 'Electronics', 'Clothing', 'Hardware',
  'Beauty', 'Agriculture', 'Health', 'Household',
  'Transport', 'Education', 'Services', 'Other',
];

export default function BusinessDashboard() {
  const navigate = useNavigate();
  const { enterprise, signOut } = useAuth();
  const { toast } = useToast();

  const [products,  setProducts]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [showAdd,   setShowAdd]   = useState(false);
  const [editing,   setEditing]   = useState(null);
  const [saving,    setSaving]    = useState(false);

  const emptyForm = { name: '', description: '', price: '', category: '', phone: '', whatsapp: '' };
  const [form,     setForm]     = useState(emptyForm);
  const [images,   setImages]   = useState([]); // [{ file, preview }]
  const [errors,   setErrors]   = useState({});

  useEffect(() => { if (enterprise) load(); }, [enterprise]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('enterprise_id', enterprise.id)
        .order('created_at', { ascending: false });
      setProducts(data || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim())             errs.name  = 'Name is required';
    if (!form.price || +form.price<=0) errs.price = 'Enter a valid price';
    setErrors(errs);
    return !Object.keys(errs).length;
  };

  const handleAddImage = (file, preview) => {
    if (images.length >= 5) { toast({ title: 'Max 5 images per listing' }); return; }
    setImages(prev => [...prev, { file, preview }]);
  };

  const handleRemoveImage = (idx) => setImages(prev => prev.filter((_,i) => i !== idx));

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const id  = editing?.id || uuidv4();
      const now = new Date().toISOString();

      // Upload any new images
      const uploadedUrls = [];
      for (const img of images) {
        if (img.file) {
          try {
            const url = await uploadProductImage(img.file, enterprise.id, `${id}-${Date.now()}`);
            uploadedUrls.push(url);
          } catch (e) { console.warn('Image upload failed:', e.message); }
        } else if (img.preview) {
          uploadedUrls.push(img.preview); // already-uploaded URL
        }
      }

      const record = {
        id,
        enterprise_id: enterprise.id,
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: parseFloat(form.price),
        category: form.category || null,
        // new directory columns — will be ignored by Supabase if migration not run yet
        ...(form.phone.trim()    && { phone:    form.phone.trim() }),
        ...(form.whatsapp.trim() && { whatsapp: form.whatsapp.trim() }),
        images:       uploadedUrls,
        image_url:    uploadedUrls[0] || null,
        is_active:    true,
        is_published: true, // published by default — owner can hide if needed
        // required by original schema
        stock_quantity:      0,
        low_stock_threshold: 5,
        sku:                 null,
        version:  (editing?.version || 0) + 1,
        created_at: editing?.created_at || now,
        updated_at: now,
      };

      // Try with new columns first, fall back without them if migration not run
      let error;
      if (editing) {
        ({ error } = await supabase.from('products').update(record).eq('id', id));
      } else {
        ({ error } = await supabase.from('products').insert(record));
        // If column doesn't exist yet (migration pending), retry without new columns
        if (error && (error.code === '42703' || error.message?.includes('column'))) {
          const { is_published, images, phone, whatsapp, ...safeRecord } = record;
          ({ error } = await supabase.from('products').insert(safeRecord));
        }
      }

      if (error) throw error;

      toast({ title: editing ? 'Listing updated' : 'Listing created' });
      setShowAdd(false);
      setEditing(null);
      setForm(emptyForm);
      setImages([]);
      setErrors({});
      load();
    } catch (err) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const startEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      description: p.description || '',
      price: p.price?.toString() || '',
      category: p.category || '',
      phone: p.phone || '',
      whatsapp: p.whatsapp || '',
    });
    // Load existing images as already-uploaded previews
    const imgs = (p.images && p.images.length > 0)
      ? p.images.map(url => ({ file: null, preview: url }))
      : p.image_url ? [{ file: null, preview: p.image_url }] : [];
    setImages(imgs);
    setShowAdd(true);
  };

  const togglePublish = async (p) => {
    const newVal = !p.is_published;

    // Update UI immediately so the user sees the change right away
    setProducts(prev => prev.map(x => x.id === p.id ? { ...x, is_published: newVal } : x));

    const { error } = await supabase
      .from('products')
      .update({ is_published: newVal })
      .eq('id', p.id);

    if (error) {
      // Roll back the optimistic update
      setProducts(prev => prev.map(x => x.id === p.id ? { ...x, is_published: p.is_published } : x));
      toast({
        title: 'Could not update',
        description: error.code === '42703'
          ? 'Run the SQL migration in Supabase first to enable publish/hide.'
          : error.message,
        variant: 'destructive'
      });
      return;
    }
    toast({ title: newVal ? '✅ Live in directory' : '🙈 Hidden from directory' });
  };

  const handleDelete = async (p) => {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    await supabase.from('products').delete().eq('id', p.id);
    load();
    toast({ title: 'Listing deleted' });
  };

  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const publishedCount = products.filter(p => p.is_published).length;

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Header */}
      <header className="bg-white border-b shadow-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <img src={logo} alt="LookUp" className="h-10 w-10 rounded-xl" />
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-gray-900 truncate">{enterprise?.business_name || 'My Business'}</h1>
            <p className="text-xs text-gray-500">{publishedCount} listing{publishedCount!==1?'s':''} live</p>
          </div>
          <button onClick={() => navigate('/')}
            className="text-gray-500 hover:text-blue-600 p-2 rounded-lg hover:bg-blue-50 transition-colors" title="View directory">
            <Globe className="h-5 w-5" />
          </button>
          <button onClick={() => navigate('/settings')}
            className="text-gray-500 hover:text-gray-700 p-2 rounded-lg hover:bg-gray-100 transition-colors" title="Settings">
            <Settings className="h-5 w-5" />
          </button>
          <button onClick={handleSignOut}
            className="text-gray-500 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-colors" title="Sign out">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">

        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Your Listings</h2>
            <p className="text-sm text-gray-500">Add products or services and publish them to the directory</p>
          </div>
          <Button onClick={() => { setShowAdd(true); setEditing(null); setForm(emptyForm); setImages([]); setErrors({}); }}
            className="bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="h-4 w-4 mr-1" /> Add Listing
          </Button>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-3">
          <Card><CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-gray-900">{products.length}</p>
            <p className="text-xs text-gray-500">Total</p>
          </CardContent></Card>
          <Card><CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-green-600">{publishedCount}</p>
            <p className="text-xs text-gray-500">Published</p>
          </CardContent></Card>
          <Card><CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-gray-400">{products.length - publishedCount}</p>
            <p className="text-xs text-gray-500">Hidden</p>
          </CardContent></Card>
        </div>

        {/* Product list */}
        {loading ? (
          <div className="text-center py-16"><Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto" /></div>
        ) : products.length === 0 ? (
          <div className="text-center py-16">
            <Package className="h-14 w-14 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-gray-600">No listings yet</h3>
            <p className="text-gray-400 text-sm mt-1">Add your first product or service to appear in the directory</p>
            <Button onClick={() => setShowAdd(true)} className="mt-4 bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="h-4 w-4 mr-1" /> Add First Listing
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map(p => {
              const thumb = (p.images?.[0]) || p.image_url;
              return (
                <Card key={p.id} className={`overflow-hidden ${!p.is_published ? 'opacity-60' : ''}`}>
                  <div className="relative aspect-video bg-gray-100">
                    {thumb
                      ? <img src={thumb} alt={p.name} className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center text-5xl">📦</div>
                    }
                    <span className={`absolute top-2 right-2 text-xs font-bold px-2 py-0.5 rounded-full ${
                      p.is_published ? 'bg-green-500 text-white' : 'bg-gray-400 text-white'
                    }`}>
                      {p.is_published ? 'Live' : 'Hidden'}
                    </span>
                    {p.images?.length > 1 && (
                      <span className="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded-full">
                        +{p.images.length - 1} photos
                      </span>
                    )}
                  </div>
                  <CardContent className="p-3">
                    <h3 className="font-semibold text-gray-900 truncate">{p.name}</h3>
                    {p.category && <span className="text-xs text-blue-600">{p.category}</span>}
                    <p className="text-lg font-bold text-blue-600 mt-1">${Number(p.price).toFixed(2)}</p>
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => startEdit(p)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg border border-gray-200 text-xs font-medium hover:bg-gray-50">
                        <Edit2 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button onClick={() => togglePublish(p)}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          p.is_published
                            ? 'bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100'
                            : 'bg-green-50 text-green-600 border border-green-200 hover:bg-green-100'
                        }`}>
                        {p.is_published ? <><EyeOff className="h-3.5 w-3.5" /> Hide</> : <><Eye className="h-3.5 w-3.5" /> Publish</>}
                      </button>
                      <button onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl max-h-[95vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}>
            <div className="p-5 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">{editing ? 'Edit Listing' : 'New Listing'}</h2>
                <button onClick={() => { setShowAdd(false); setEditing(null); }} className="text-gray-400 text-2xl">×</button>
              </div>

              {/* Images */}
              <div>
                <Label className="mb-2 block">Photos (up to 5)</Label>
                <div className="flex gap-2 flex-wrap">
                  {images.map((img, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border-2 border-gray-200">
                      <img src={img.preview} alt="" className="w-full h-full object-cover" />
                      <button onClick={() => handleRemoveImage(idx)}
                        className="absolute top-0 right-0 bg-red-500 text-white w-5 h-5 flex items-center justify-center text-xs rounded-bl-lg">×</button>
                    </div>
                  ))}
                  {images.length < 5 && (
                    <ImagePicker size="sm"
                      value={null}
                      onChange={handleAddImage}
                      onRemove={() => {}} />
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">{images.length}/5 photos</p>
              </div>

              {/* Name */}
              <div>
                <Label>Product / Service Name *</Label>
                <Input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}
                  placeholder="e.g. Fresh Tomatoes, Web Design, Plumbing"
                  className={`mt-1 ${errors.name?'border-red-400':''}`} />
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
              </div>

              {/* Description */}
              <div>
                <Label>Description</Label>
                <textarea value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}
                  placeholder="Describe what you're offering…"
                  rows={3}
                  className="mt-1 w-full p-2 border border-border rounded-md bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>

              {/* Price + Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Price ($) *</Label>
                  <Input type="number" step="0.01" min="0" value={form.price}
                    onChange={e=>setForm(f=>({...f,price:e.target.value}))}
                    placeholder="0.00" className={`mt-1 ${errors.price?'border-red-400':''}`} />
                  {errors.price && <p className="text-xs text-red-500 mt-1">{errors.price}</p>}
                </div>
                <div>
                  <Label>Category</Label>
                  <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}
                    className="mt-1 w-full p-2 border border-border rounded-md bg-background text-sm">
                    <option value="">— Select —</option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* Contact */}
              <div>
                <Label>Phone Number (for Call button)</Label>
                <Input value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))}
                  placeholder="+263771234567" className="mt-1" />
              </div>
              <div>
                <Label>WhatsApp Number</Label>
                <Input value={form.whatsapp} onChange={e=>setForm(f=>({...f,whatsapp:e.target.value}))}
                  placeholder="+263771234567" className="mt-1" />
                <p className="text-xs text-gray-400 mt-1">Leave blank to use business phone number</p>
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => { setShowAdd(false); setEditing(null); }} className="flex-1">Cancel</Button>
                <Button onClick={handleSave} disabled={saving} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                  {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</> : editing ? 'Save Changes' : 'Create Listing'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
