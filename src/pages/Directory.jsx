import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Search, Store, Phone, MessageCircle, Grid, List, ChevronRight, X } from 'lucide-react';
import logo from '@/assets/logo.png';

const CATEGORIES = [
  'All', 'Food & Drinks', 'Electronics', 'Clothing', 'Hardware',
  'Beauty', 'Agriculture', 'Health', 'Household', 'Transport',
  'Education', 'Services', 'Other',
];

const CATEGORY_ICONS = {
  'All': '🛍️', 'Food & Drinks': '🍎', 'Electronics': '📱', 'Clothing': '👕',
  'Hardware': '🔧', 'Beauty': '💄', 'Agriculture': '🌱', 'Health': '💊',
  'Household': '🏠', 'Transport': '🚗', 'Education': '📚', 'Services': '⚡', 'Other': '📦',
};

export default function Directory() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [products,  setProducts]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState('');
  const [category,  setCategory]  = useState('All');
  const [view,      setView]      = useState('grid');
  const [selected,  setSelected]  = useState(null);
  const [imgIndex,  setImgIndex]  = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Build base query - works for both logged-in and anonymous users
      let query = supabase
        .from('products')
        .select(`
          id, name, description, price, images, image_url,
          category, whatsapp, phone,
          enterprises ( id, business_name, tagline, address, phone_number, theme_color )
        `)
        .eq('is_active', true)
        .order('updated_at', { ascending: false });

      if (category !== 'All') query = query.eq('category', category);
      if (search.trim()) {
        const q = search.toLowerCase();
        query = query.or(`name.ilike.%${search.trim()}%,description.ilike.%${search.trim()}%`);
      }

      // Try with is_published filter first
      let { data, error } = await query.eq('is_published', true);

      // If is_published column doesn't exist yet, load ALL active products
      if (error && (error.code === '42703' || error.message?.includes('is_published') || error.message?.includes('column'))) {
        console.info('[directory] is_published column not found — showing all active products');
        const result = await supabase
          .from('products')
          .select(`
            id, name, description, price, image_url,
            category, whatsapp, phone,
            enterprises ( id, business_name, tagline, address, phone_number, theme_color )
          `)
          .eq('is_active', true)
          .order('updated_at', { ascending: false });
        data  = result.data;
        error = result.error;
      }

      if (error) throw error;

      let filtered = data || [];

      // Apply client-side filters (fallback if server-side failed)
      if (category !== 'All') filtered = filtered.filter(p => p.category === category);
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter(p =>
          p.name?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.enterprises?.business_name?.toLowerCase().includes(q)
        );
      }

      setProducts(filtered);
    } catch (err) {
      console.error('Directory load error:', err.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const firstImage = (p) => {
    if (p.images && Array.isArray(p.images) && p.images.length > 0) return p.images[0];
    if (p.image_url) return p.image_url;
    return null;
  };

  const allImages = (p) => {
    if (p.images && Array.isArray(p.images) && p.images.length > 0) return p.images;
    if (p.image_url) return [p.image_url];
    return [];
  };

  const handleCall = (p) => {
    const num = p.phone || p.enterprises?.phone_number;
    if (num) window.open(`tel:${num}`);
    else alert('No phone number available for this listing.');
  };

  const handleWhatsApp = (p) => {
    const raw = p.whatsapp || p.phone || p.enterprises?.phone_number || '';
    const num = raw.replace(/\D/g, '');
    if (!num) { alert('No WhatsApp number available.'); return; }
    const msg = encodeURIComponent(`Hi, I saw your listing for "${p.name}" on LookUp. I'm interested!`);
    window.open(`https://wa.me/${num}?text=${msg}`, '_blank');
  };

  const openDetail = (p) => { setSelected(p); setImgIndex(0); };
  const fmt = (n) => `$${Number(n).toFixed(2)}`;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* ── Sticky header ── */}
      <header className="bg-white border-b shadow-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2 flex-shrink-0 cursor-pointer" onClick={() => navigate('/')}>
            <img src={logo} alt="LookUp" className="h-9 w-9 rounded-xl" />
            <span className="text-lg font-extrabold text-blue-600 hidden sm:block">LookUp</span>
          </div>

          {/* Search bar */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search products, services, businesses…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-full border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Right button */}
          {!authLoading && (
            user
              ? <button onClick={() => navigate('/business')}
                  className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-full">
                  My Dashboard
                </button>
              : <button onClick={() => navigate('/signup')}
                  className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-full whitespace-nowrap">
                  Sell on LookUp
                </button>
          )}
        </div>

        {/* Category pills */}
        <div className="max-w-6xl mx-auto px-4 pb-2 flex gap-2 overflow-x-auto" style={{scrollbarWidth:'none'}}>
          {CATEGORIES.map(cat => (
            <button key={cat} onClick={() => setCategory(cat)}
              className={`flex-shrink-0 flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                category === cat ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}>
              <span>{CATEGORY_ICONS[cat]}</span> {cat}
            </button>
          ))}
        </div>
      </header>

      {/* ── Hero banner (only shown on first load with no search/filter) ── */}
      {!search && category === 'All' && !loading && (
        <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white px-4 py-10 text-center">
          <h1 className="text-3xl md:text-4xl font-extrabold mb-2 drop-shadow">
            Zimbabwe's Business Directory
          </h1>
          <p className="text-blue-100 text-base md:text-lg max-w-lg mx-auto mb-5">
            Browse products &amp; services from local businesses. Find what you need and contact the supplier directly.
          </p>
          {!user && (
            <button onClick={() => navigate('/signup')}
              className="inline-flex items-center gap-2 bg-white text-blue-600 font-bold px-6 py-3 rounded-full hover:bg-blue-50 shadow-lg transition-colors">
              <Store className="h-4 w-4" />
              List Your Business Free
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* ── Results bar ── */}
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <p className="text-sm text-gray-500 font-medium">
          {loading ? 'Loading listings…' : (
            products.length === 0
              ? 'No listings found'
              : `${products.length} listing${products.length !== 1 ? 's' : ''}`
          )}
        </p>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          <button onClick={() => setView('grid')}
            className={`p-1.5 rounded-md transition-colors ${view==='grid' ? 'bg-white shadow text-blue-600' : 'text-gray-400'}`}>
            <Grid className="h-4 w-4" />
          </button>
          <button onClick={() => setView('list')}
            className={`p-1.5 rounded-md transition-colors ${view==='list' ? 'bg-white shadow text-blue-600' : 'text-gray-400'}`}>
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Listings ── */}
      <main className="max-w-6xl mx-auto px-4 pb-16 flex-1 w-full">

        {/* Loading skeletons */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({length: 8}).map((_,i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-sm animate-pulse">
                <div className="bg-gray-200 aspect-square" />
                <div className="p-3 space-y-2">
                  <div className="h-3 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>

        ) : products.length === 0 ? (
          /* Empty state */
          <div className="text-center py-20 px-4">
            <div className="text-6xl mb-4">🛒</div>
            <h3 className="text-xl font-bold text-gray-700 mb-2">
              {search ? `No results for "${search}"` : 'No listings yet in this category'}
            </h3>
            <p className="text-gray-400 mb-6 max-w-sm mx-auto">
              {search
                ? 'Try different keywords or browse all categories.'
                : 'Be the first business to list here and reach thousands of customers.'}
            </p>
            {search
              ? <button onClick={() => { setSearch(''); setCategory('All'); }}
                  className="bg-blue-600 text-white px-6 py-2.5 rounded-full font-semibold hover:bg-blue-700">
                  Clear Search
                </button>
              : !user && (
                  <button onClick={() => navigate('/signup')}
                    className="bg-blue-600 text-white px-6 py-2.5 rounded-full font-semibold hover:bg-blue-700 inline-flex items-center gap-2">
                    <Store className="h-4 w-4" /> List Your Business
                  </button>
                )
            }
          </div>

        ) : view === 'grid' ? (
          /* Grid view */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map(p => (
              <div key={p.id} onClick={() => openDetail(p)}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg cursor-pointer transition-all group border border-gray-100">
                {/* Image */}
                <div className="relative aspect-square bg-gray-100 overflow-hidden">
                  {firstImage(p)
                    ? <img src={firstImage(p)} alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    : <div className="w-full h-full flex items-center justify-center text-5xl bg-gradient-to-br from-gray-50 to-gray-200">
                        {CATEGORY_ICONS[p.category] || '📦'}
                      </div>
                  }
                  {p.category && (
                    <span className="absolute top-2 left-2 bg-black/50 backdrop-blur-sm text-white text-xs px-2 py-0.5 rounded-full">
                      {p.category}
                    </span>
                  )}
                  {/* Quick contact buttons on hover */}
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={e=>{e.stopPropagation();handleCall(p)}}
                      className="flex-1 flex items-center justify-center gap-1 bg-white/90 text-gray-900 text-xs font-semibold py-1.5 rounded-lg hover:bg-white">
                      <Phone className="h-3 w-3" /> Call
                    </button>
                    <button onClick={e=>{e.stopPropagation();handleWhatsApp(p)}}
                      className="flex-1 flex items-center justify-center gap-1 bg-green-500 text-white text-xs font-semibold py-1.5 rounded-lg hover:bg-green-600">
                      <MessageCircle className="h-3 w-3" /> WhatsApp
                    </button>
                  </div>
                </div>
                {/* Info */}
                <div className="p-3">
                  <h3 className="font-semibold text-sm text-gray-900 truncate">{p.name}</h3>
                  <p className="text-xs text-gray-400 truncate mt-0.5">{p.enterprises?.business_name}</p>
                  <p className="text-base font-bold text-blue-600 mt-1.5">{fmt(p.price)}</p>
                </div>
              </div>
            ))}
          </div>

        ) : (
          /* List view */
          <div className="space-y-3">
            {products.map(p => (
              <div key={p.id} onClick={() => openDetail(p)}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md cursor-pointer transition-all flex gap-0 border border-gray-100">
                <div className="w-24 h-24 bg-gray-100 flex-shrink-0 overflow-hidden">
                  {firstImage(p)
                    ? <img src={firstImage(p)} alt={p.name} className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center text-3xl">{CATEGORY_ICONS[p.category]||'📦'}</div>
                  }
                </div>
                <div className="flex-1 min-w-0 p-3">
                  <h3 className="font-semibold text-gray-900 truncate">{p.name}</h3>
                  <p className="text-xs text-gray-400">{p.enterprises?.business_name}</p>
                  {p.description && <p className="text-xs text-gray-500 truncate mt-0.5 line-clamp-1">{p.description}</p>}
                  <p className="text-base font-bold text-blue-600 mt-1">{fmt(p.price)}</p>
                </div>
                <div className="flex flex-col gap-2 justify-center px-3">
                  <button onClick={e=>{e.stopPropagation();handleCall(p)}}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 p-2 rounded-full transition-colors">
                    <Phone className="h-4 w-4" />
                  </button>
                  <button onClick={e=>{e.stopPropagation();handleWhatsApp(p)}}
                    className="bg-green-500 hover:bg-green-600 text-white p-2 rounded-full transition-colors">
                    <MessageCircle className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom CTA for non-logged users */}
        {!loading && !user && products.length > 0 && (
          <div className="mt-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-center text-white">
            <h3 className="text-xl font-bold mb-2">Want to sell on LookUp?</h3>
            <p className="text-blue-100 text-sm mb-4">
              Join hundreds of businesses already connecting with customers across Zimbabwe.
            </p>
            <button onClick={() => navigate('/signup')}
              className="bg-white text-blue-600 font-bold px-6 py-2.5 rounded-full hover:bg-blue-50 transition-colors">
              Create Your Business Listing — It's Free
            </button>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="bg-gray-900 text-gray-400 text-center py-5 text-sm">
        <p className="font-semibold text-white mb-1">LookUp Zimbabwe</p>
        <p>Connecting customers with local businesses · {new Date().getFullYear()}</p>
        {!user && (
          <button onClick={() => navigate('/signup')}
            className="mt-3 text-blue-400 hover:text-blue-300 underline text-xs">
            List your business for free →
          </button>
        )}
      </footer>

      {/* ── Product Detail Modal ── */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelected(null)}>
          <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl overflow-hidden max-h-[95vh] flex flex-col"
            onClick={e => e.stopPropagation()}>

            {/* Main image */}
            <div className="relative bg-gray-100 aspect-video flex-shrink-0">
              {allImages(selected).length > 0
                ? <img src={allImages(selected)[imgIndex]} alt={selected.name} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center text-8xl bg-gradient-to-br from-gray-50 to-gray-200">
                    {CATEGORY_ICONS[selected.category] || '📦'}
                  </div>
              }
              {/* Close */}
              <button onClick={() => setSelected(null)}
                className="absolute top-3 right-3 bg-black/50 hover:bg-black/70 text-white rounded-full w-9 h-9 flex items-center justify-center transition-colors">
                <X className="h-5 w-5" />
              </button>
              {/* Image nav dots */}
              {allImages(selected).length > 1 && (
                <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
                  {allImages(selected).map((img, i) => (
                    <button key={i} onClick={() => setImgIndex(i)}
                      className={`w-2 h-2 rounded-full transition-all ${i===imgIndex ? 'bg-white scale-125' : 'bg-white/50'}`} />
                  ))}
                </div>
              )}
              {/* Thumbnail strip */}
              {allImages(selected).length > 1 && (
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-1 px-4">
                  {allImages(selected).map((img, i) => (
                    <img key={i} src={img} alt="" onClick={() => setImgIndex(i)}
                      className={`w-12 h-12 rounded-lg object-cover cursor-pointer border-2 transition-all ${i===imgIndex ? 'border-blue-500 scale-110' : 'border-white/50 opacity-70'}`} />
                  ))}
                </div>
              )}
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 p-5 space-y-4">
              {/* Name + price */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{selected.name}</h2>
                  {selected.category && (
                    <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full mt-1">
                      {CATEGORY_ICONS[selected.category]} {selected.category}
                    </span>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-2xl font-extrabold text-blue-600">{fmt(selected.price)}</p>
                </div>
              </div>

              {/* Description */}
              {selected.description && (
                <p className="text-gray-600 text-sm leading-relaxed bg-gray-50 rounded-xl p-3">
                  {selected.description}
                </p>
              )}

              {/* Business card */}
              {selected.enterprises && (
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl flex-shrink-0"
                    style={{ backgroundColor: selected.enterprises.theme_color || '#3B82F6' }}>
                    {selected.enterprises.business_name?.[0]?.toUpperCase() || 'B'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate">{selected.enterprises.business_name}</p>
                    {selected.enterprises.tagline && <p className="text-xs text-gray-500 truncate">{selected.enterprises.tagline}</p>}
                    {selected.enterprises.address && <p className="text-xs text-gray-400 mt-0.5 truncate">📍 {selected.enterprises.address}</p>}
                  </div>
                </div>
              )}

              {/* Contact buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => handleCall(selected)}
                  className="flex items-center justify-center gap-2 border-2 border-gray-300 hover:border-gray-400 text-gray-700 font-semibold py-3.5 rounded-xl transition-colors">
                  <Phone className="h-5 w-5" />
                  Call
                </button>
                <button onClick={() => handleWhatsApp(selected)}
                  className="flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white font-semibold py-3.5 rounded-xl transition-colors shadow-sm">
                  <MessageCircle className="h-5 w-5" />
                  WhatsApp
                </button>
              </div>

              <p className="text-center text-xs text-gray-400 pb-2">
                Contact the seller directly. Transactions happen outside LookUp.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
