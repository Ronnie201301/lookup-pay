import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { uploadProductImage } from '@/services/imageService';
import ImagePicker from '@/components/ImagePicker';
import { v4 as uuidv4 } from 'uuid';
import LookUpLogo from '@/components/LookUpLogo';
import {
  Plus, Edit2, Eye, EyeOff, Trash2, Package, Loader2,
  Settings, LogOut, Globe, LayoutGrid, TrendingUp,
  Store, CheckCircle2, EyeOff as HideIcon, ChevronRight,
  Image as ImageIcon, X
} from 'lucide-react';

const CATS = [
  'Electronics','Fashion','Food & Drinks','Hardware','Beauty',
  'Agriculture','Health','Household','Transport','Education','Services','Other',
];

const STAT_CARD = ({ label, value, sub, color = 'gold' }) => {
  const colors = {
    gold:  'from-gold-500 to-gold-400',
    dark:  'from-ink-800 to-ink-700',
    green: 'from-green-500 to-green-400',
    gray:  'from-ink-200 to-ink-100',
  };
  const textColor = { gold:'text-ink', dark:'text-white', green:'text-white', gray:'text-ink-500' };
  return (
    <div className={`bg-gradient-to-br ${colors[color]} rounded-2xl p-5`}>
      <p className={`text-xs font-semibold uppercase tracking-widest opacity-70 ${textColor[color]}`}>{label}</p>
      <p className={`text-3xl font-black mt-1 ${textColor[color]}`}>{value}</p>
      {sub && <p className={`text-xs mt-1 opacity-60 ${textColor[color]}`}>{sub}</p>}
    </div>
  );
};

export default function BusinessDashboard() {
  const navigate = useNavigate();
  const { enterprise, signOut } = useAuth();

  const [products,  setProducts]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [tab,       setTab]       = useState('listings'); // listings | storefront | analytics
  const [showAdd,   setShowAdd]   = useState(false);
  const [editing,   setEditing]   = useState(null);
  const [saving,    setSaving]    = useState(false);
  const [toast,     setToast]     = useState(null);

  // Form state
  const empty = { name:'', description:'', price:'', category:'', phone:'', whatsapp:'' };
  const [form,   setForm]   = useState(empty);
  const [images, setImages] = useState([]); // [{file, preview}]
  const [errors, setErrors] = useState({});

  useEffect(() => { if (enterprise) load(); }, [enterprise]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('products').select('*')
        .eq('enterprise_id', enterprise.id)
        .order('created_at', { ascending: false });
      setProducts(data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim())             e.name  = 'Name is required';
    if (!form.price || +form.price<=0) e.price = 'Enter a valid price';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const id  = editing?.id || uuidv4();
      const now = new Date().toISOString();

      // Upload new images
      const urls = [];
      for (const img of images) {
        if (img.file) {
          try { urls.push(await uploadProductImage(img.file, enterprise.id, `${id}-${Date.now()}`)); }
          catch (e) { console.warn('Upload failed:', e.message); }
        } else if (img.preview) urls.push(img.preview);
      }

      const rec = {
        id,
        enterprise_id: enterprise.id,
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: parseFloat(form.price),
        category: form.category || null,
        ...(form.phone.trim()    && { phone:    form.phone.trim()    }),
        ...(form.whatsapp.trim() && { whatsapp: form.whatsapp.trim() }),
        images: urls,
        image_url: urls[0] || null,
        is_active: true,
        is_published: editing?.is_published ?? true,
        stock_quantity: 0, low_stock_threshold: 5, sku: null,
        version: (editing?.version || 0) + 1,
        created_at: editing?.created_at || now,
        updated_at: now,
      };

      let error;
      if (editing) {
        ({ error } = await supabase.from('products').update(rec).eq('id', id));
      } else {
        ({ error } = await supabase.from('products').insert(rec));
        if (error?.code === '42703' || error?.message?.includes('column')) {
          const { is_published, images, phone, whatsapp, ...safe } = rec;
          ({ error } = await supabase.from('products').insert(safe));
        }
      }
      if (error) throw error;

      showToast(editing ? 'Listing updated ✓' : 'Listing published ✓');
      closeModal();
      load();
    } catch (e) {
      showToast(`Error: ${e.message}`, 'error');
    } finally { setSaving(false); }
  };

  const closeModal = () => {
    setShowAdd(false); setEditing(null);
    setForm(empty); setImages([]); setErrors({});
  };

  const startEdit = (p) => {
    setEditing(p);
    setForm({ name:p.name||'', description:p.description||'', price:p.price?.toString()||'',
              category:p.category||'', phone:p.phone||'', whatsapp:p.whatsapp||'' });
    const imgs = p.images?.length>0 ? p.images.map(u=>({file:null,preview:u}))
                : p.image_url ? [{file:null,preview:p.image_url}] : [];
    setImages(imgs);
    setShowAdd(true);
  };

  const togglePublish = async (p) => {
    const v = !p.is_published;
    setProducts(prev => prev.map(x => x.id===p.id ? {...x, is_published:v} : x));
    const { error } = await supabase.from('products').update({ is_published: v }).eq('id', p.id);
    if (error) {
      setProducts(prev => prev.map(x => x.id===p.id ? {...x, is_published:p.is_published} : x));
      showToast('Could not update. Run the SQL migration first.', 'error');
    } else {
      showToast(v ? 'Listing is now live ✓' : 'Listing hidden');
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    await supabase.from('products').delete().eq('id', p.id);
    setProducts(prev => prev.filter(x => x.id !== p.id));
    showToast('Listing deleted');
  };

  const pub = products.filter(p => p.is_published);
  const hid = products.filter(p => !p.is_published);

  return (
    <div className="min-h-screen bg-ivory flex flex-col">

      {/* ── Toast ── */}
      {toast && (
        <div className={`fixed top-5 right-5 z-[60] px-5 py-3 rounded-2xl shadow-dark text-sm font-semibold
                         flex items-center gap-2 animate-slide-up ${
          toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-ink text-gold'}`}>
          {toast.type !== 'error' && <CheckCircle2 className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* ── Sidebar + main layout ── */}
      <div className="flex flex-1">

        {/* ── Sidebar (desktop) ── */}
        <aside className="hidden lg:flex flex-col w-64 bg-ink min-h-screen border-r border-ink-800 fixed top-0 left-0 z-30">
          {/* Logo */}
          <div className="px-6 py-5 border-b border-ink-800">
            <LookUpLogo variant="light" size={28} />
          </div>

          {/* Business info */}
          <div className="px-5 py-4 border-b border-ink-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-lg flex-shrink-0"
                style={{ background: enterprise?.theme_color || '#D6A83D' }}>
                {enterprise?.business_name?.[0]?.toUpperCase() || 'B'}
              </div>
              <div className="min-w-0">
                <p className="text-white font-semibold text-sm truncate">{enterprise?.business_name || 'My Business'}</p>
                <p className="text-ink-400 text-xs">{pub.length} live listing{pub.length!==1?'s':''}</p>
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-3 py-4 space-y-1">
            {[
              { id:'listings',  icon:LayoutGrid,  label:'My Listings' },
              { id:'analytics', icon:TrendingUp,  label:'Analytics' },
            ].map(item => (
              <button key={item.id} onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                  tab===item.id
                    ? 'bg-gold text-ink font-bold'
                    : 'text-ink-400 hover:text-white hover:bg-ink-800'
                }`}>
                <item.icon className="h-4 w-4 flex-shrink-0" />
                {item.label}
              </button>
            ))}
          </nav>

          {/* Bottom actions */}
          <div className="px-3 py-4 border-t border-ink-800 space-y-1">
            <button onClick={() => navigate('/')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-ink-400 hover:text-white hover:bg-ink-800 transition-colors">
              <Globe className="h-4 w-4" /> View Directory
            </button>
            <button onClick={() => navigate('/settings')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-ink-400 hover:text-white hover:bg-ink-800 transition-colors">
              <Settings className="h-4 w-4" /> Settings
            </button>
            <button onClick={async () => { await signOut(); navigate('/'); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-ink-400 hover:text-red-400 hover:bg-ink-800 transition-colors">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </aside>

        {/* ── Main content ── */}
        <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">

          {/* Top bar (mobile) */}
          <header className="lg:hidden bg-ink border-b border-ink-800 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
            <LookUpLogo variant="light" size={26} />
            <div className="flex items-center gap-2">
              <button onClick={() => navigate('/')} className="p-2 text-ink-400 hover:text-white">
                <Globe className="h-5 w-5" />
              </button>
              <button onClick={() => navigate('/settings')} className="p-2 text-ink-400 hover:text-white">
                <Settings className="h-5 w-5" />
              </button>
              <button onClick={async () => { await signOut(); navigate('/'); }} className="p-2 text-ink-400 hover:text-red-400">
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 p-5 lg:p-8 max-w-5xl mx-auto w-full">

            {/* Page header */}
            <div className="flex items-center justify-between mb-7">
              <div>
                <h1 className="text-2xl font-display font-black text-ink">
                  {tab === 'listings' ? 'My Listings' : 'Analytics'}
                </h1>
                <p className="text-sm text-ink-400 mt-0.5">
                  {tab === 'listings' ? 'Manage your products and services' : 'Track your listing performance'}
                </p>
              </div>
              {tab === 'listings' && (
                <button onClick={() => { setShowAdd(true); setEditing(null); setForm(empty); setImages([]); setErrors({}); }}
                  className="btn-gold shadow-gold-sm">
                  <Plus className="h-4 w-4" /> Add Listing
                </button>
              )}
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-7">
              <STAT_CARD label="Total Listings" value={products.length} color="dark" />
              <STAT_CARD label="Live"            value={pub.length}      color="gold" sub="Visible in directory" />
              <STAT_CARD label="Hidden"          value={hid.length}      color="gray" sub="Not shown publicly" />
            </div>

            {/* ── Listings tab ── */}
            {tab === 'listings' && (
              loading ? (
                <div className="text-center py-16">
                  <Loader2 className="h-10 w-10 animate-spin text-gold mx-auto" />
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-3xl border border-ink-100 shadow-card">
                  <div className="w-20 h-20 bg-gold-100 rounded-full flex items-center justify-center mx-auto mb-5">
                    <Package className="h-9 w-9 text-gold" />
                  </div>
                  <h3 className="text-xl font-display font-bold text-ink mb-2">No listings yet</h3>
                  <p className="text-ink-400 mb-7 max-w-sm mx-auto text-sm">
                    Add your first product or service to start appearing in the LookUp directory.
                  </p>
                  <button onClick={() => setShowAdd(true)} className="btn-gold shadow-gold">
                    <Plus className="h-4 w-4" /> Add First Listing
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {products.map(p => {
                    const thumb = p.images?.[0] || p.image_url;
                    return (
                      <div key={p.id}
                        className="bg-white rounded-2xl border border-ink-100 shadow-card hover:shadow-card-hover transition-shadow overflow-hidden group">
                        {/* Image */}
                        <div className="relative aspect-video bg-ink-50 overflow-hidden">
                          {thumb
                            ? <img src={thumb} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                            : <div className="w-full h-full flex items-center justify-center">
                                <ImageIcon className="h-10 w-10 text-ink-200" />
                              </div>
                          }
                          {/* Status badge */}
                          <span className={`absolute top-2.5 left-2.5 text-xs font-bold px-2.5 py-1 rounded-full ${
                            p.is_published ? 'bg-green-500 text-white' : 'bg-ink-700 text-ink-300'
                          }`}>
                            {p.is_published ? '● Live' : '● Hidden'}
                          </span>
                          {/* Image count */}
                          {(p.images?.length||0) > 1 && (
                            <span className="absolute top-2.5 right-2.5 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded-full">
                              {p.images.length} photos
                            </span>
                          )}
                        </div>

                        {/* Info */}
                        <div className="p-4">
                          <h3 className="font-bold text-ink truncate">{p.name}</h3>
                          {p.category && <span className="text-xs text-gold font-medium">{p.category}</span>}
                          <p className="text-xl font-black text-ink mt-1">${Number(p.price).toFixed(2)}</p>

                          {/* Actions */}
                          <div className="flex gap-2 mt-3">
                            <button onClick={() => startEdit(p)}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl
                                         border border-ink-200 text-ink-500 hover:border-gold hover:text-gold
                                         text-xs font-semibold transition-colors">
                              <Edit2 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button onClick={() => togglePublish(p)}
                              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                                p.is_published
                                  ? 'border border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100'
                                  : 'border border-green-200 bg-green-50 text-green-600 hover:bg-green-100'
                              }`}>
                              {p.is_published
                                ? <><EyeOff className="h-3.5 w-3.5" /> Hide</>
                                : <><Eye className="h-3.5 w-3.5" /> Publish</>
                              }
                            </button>
                            <button onClick={() => handleDelete(p)}
                              className="p-2 rounded-xl border border-red-200 text-red-400 hover:bg-red-50 transition-colors">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* ── Analytics tab (placeholder) ── */}
            {tab === 'analytics' && (
              <div className="bg-white rounded-3xl border border-ink-100 shadow-card p-10 text-center">
                <div className="w-16 h-16 bg-gold-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <TrendingUp className="h-7 w-7 text-gold" />
                </div>
                <h3 className="text-xl font-bold text-ink mb-2">Analytics Coming Soon</h3>
                <p className="text-ink-400 text-sm max-w-xs mx-auto">
                  View listing impressions, Call clicks, and WhatsApp contacts once analytics tracking is live.
                </p>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-ink border-t border-ink-800 flex z-20">
        {[
          { id:'listings',  icon:LayoutGrid, label:'Listings' },
          { id:'analytics', icon:TrendingUp, label:'Analytics' },
        ].map(item => (
          <button key={item.id} onClick={() => setTab(item.id)}
            className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors ${
              tab===item.id ? 'text-gold' : 'text-ink-400'
            }`}>
            <item.icon className="h-5 w-5" />
            {item.label}
          </button>
        ))}
        <button onClick={() => setShowAdd(true)}
          className="flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium text-gold">
          <div className="bg-gold rounded-full p-1"><Plus className="h-4 w-4 text-ink" /></div>
          Add
        </button>
      </nav>

      {/* ════════════════════════════════════════
          ADD / EDIT MODAL
      ════════════════════════════════════════ */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={e => { if(e.target === e.currentTarget) closeModal(); }}>
          <div className="bg-white w-full sm:max-w-xl sm:rounded-3xl max-h-[96vh] overflow-y-auto animate-slide-up">
            {/* Modal header */}
            <div className="flex items-center justify-between p-6 border-b border-ink-100 sticky top-0 bg-white z-10 rounded-t-3xl">
              <h2 className="text-xl font-display font-black text-ink">
                {editing ? 'Edit Listing' : 'New Listing'}
              </h2>
              <button onClick={closeModal}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-ink-100 hover:bg-ink-200 transition-colors">
                <X className="h-4 w-4 text-ink" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Images */}
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">
                  Photos <span className="text-ink-400 font-normal">(up to 5)</span>
                </label>
                <div className="flex gap-2 flex-wrap">
                  {images.map((img, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-ink-200 group/img">
                      <img src={img.preview} alt="" className="w-full h-full object-cover" />
                      <button onClick={() => setImages(prev => prev.filter((_,idx)=>idx!==i))}
                        className="absolute inset-0 bg-black/50 opacity-0 group-hover/img:opacity-100 transition-opacity
                                   flex items-center justify-center">
                        <X className="h-5 w-5 text-white" />
                      </button>
                    </div>
                  ))}
                  {images.length < 5 && (
                    <div className="w-20 h-20">
                      <ImagePicker size="md"
                        value={null}
                        onChange={(file, preview) => {
                          if (images.length >= 5) return;
                          setImages(prev => [...prev, { file, preview }]);
                        }}
                        onRemove={() => {}} />
                    </div>
                  )}
                </div>
                <p className="text-xs text-ink-400 mt-1.5">{images.length}/5 photos added</p>
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">
                  Name <span className="text-red-500">*</span>
                </label>
                <input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}
                  placeholder="e.g. Fresh Tomatoes, Web Design, Plumbing Service"
                  className={`lu-input ${errors.name ? 'ring-2 ring-red-400 border-transparent' : ''}`} />
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Description</label>
                <textarea value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}
                  placeholder="Describe your product or service in detail…"
                  rows={3}
                  className="lu-input resize-none" />
              </div>

              {/* Price + Category */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">
                    Price (USD) <span className="text-red-500">*</span>
                  </label>
                  <input type="number" step="0.01" min="0" value={form.price}
                    onChange={e=>setForm(f=>({...f,price:e.target.value}))}
                    placeholder="0.00"
                    className={`lu-input ${errors.price ? 'ring-2 ring-red-400 border-transparent' : ''}`} />
                  {errors.price && <p className="text-xs text-red-500 mt-1">{errors.price}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">Category</label>
                  <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}
                    className="lu-input bg-white">
                    <option value="">— Select —</option>
                    {CATS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* Contact */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">Phone Number</label>
                  <input value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))}
                    placeholder="+263771234567" className="lu-input" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">WhatsApp</label>
                  <input value={form.whatsapp} onChange={e=>setForm(f=>({...f,whatsapp:e.target.value}))}
                    placeholder="+263771234567" className="lu-input" />
                </div>
              </div>
              <p className="text-xs text-ink-400 -mt-2">Leave blank to use your business number from Settings.</p>

              {/* Submit */}
              <div className="flex gap-3 pt-2">
                <button onClick={closeModal}
                  className="flex-1 py-3 rounded-2xl border-2 border-ink-200 text-ink-500 font-semibold hover:bg-ink-50 transition-colors">
                  Cancel
                </button>
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 btn-gold py-3 rounded-2xl shadow-gold justify-center">
                  {saving
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                    : editing ? 'Save Changes' : 'Publish Listing'
                  }
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
