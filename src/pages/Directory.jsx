import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import {
  Search, Phone, MessageCircle, Grid3X3, List,
  ChevronRight, X, MapPin, Store, ArrowRight,
  Sparkles, ShieldCheck, Zap
} from 'lucide-react';
import LookUpLogo from '@/components/LookUpLogo';

/* ── Categories ─────────────────────────────────────────────────── */
const CATS = [
  { label: 'All',           icon: '✦'  },
  { label: 'Electronics',   icon: '📱' },
  { label: 'Fashion',       icon: '👗' },
  { label: 'Food & Drinks', icon: '🍎' },
  { label: 'Hardware',      icon: '🔧' },
  { label: 'Beauty',        icon: '💄' },
  { label: 'Agriculture',   icon: '🌱' },
  { label: 'Health',        icon: '💊' },
  { label: 'Household',     icon: '🏠' },
  { label: 'Transport',     icon: '🚗' },
  { label: 'Education',     icon: '📚' },
  { label: 'Services',      icon: '⚡' },
  { label: 'Other',         icon: '📦' },
];

const SORT_OPTIONS = [
  { value: 'newest',    label: 'Newest First' },
  { value: 'price_asc', label: 'Price: Low → High' },
  { value: 'price_desc', label: 'Price: High → Low' },
  { value: 'name',      label: 'Name A–Z' },
];

export default function Directory() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [products,  setProducts]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category,  setCategory]  = useState('All');
  const [sort,      setSort]      = useState('newest');
  const [view,      setView]      = useState('grid');
  const [selected,  setSelected]  = useState(null);
  const [imgIdx,    setImgIdx]    = useState(0);
  const [menuOpen,  setMenuOpen]  = useState(false);
  const searchRef = useRef(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  /* ── Load listings ──────────────────────────────────────────── */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      let q = supabase
        .from('products')
        .select(`
          id, name, description, price, images, image_url,
          category, whatsapp, phone,
          enterprises ( id, business_name, tagline, address, phone_number, theme_color )
        `)
        .eq('is_active', true);

      // Try published filter — gracefully fall back if column missing
      let { data, error } = await q.eq('is_published', true);
      if (error && (error.code === '42703' || error.message?.includes('is_published'))) {
        ({ data, error } = await supabase
          .from('products')
          .select(`id, name, description, price, image_url, category, whatsapp, phone,
                   enterprises ( id, business_name, tagline, address, phone_number, theme_color )`)
          .eq('is_active', true));
      }
      if (error) throw error;

      let list = data || [];

      // Client-side filters
      if (category !== 'All') list = list.filter(p => p.category === category);
      if (debouncedSearch.trim()) {
        const q2 = debouncedSearch.toLowerCase();
        list = list.filter(p =>
          p.name?.toLowerCase().includes(q2) ||
          p.description?.toLowerCase().includes(q2) ||
          p.enterprises?.business_name?.toLowerCase().includes(q2)
        );
      }

      // Sort
      if (sort === 'price_asc')  list = [...list].sort((a,b) => a.price - b.price);
      if (sort === 'price_desc') list = [...list].sort((a,b) => b.price - a.price);
      if (sort === 'name')       list = [...list].sort((a,b) => (a.name||'').localeCompare(b.name||''));

      setProducts(list);
    } catch (err) {
      console.error('[Directory]', err.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [category, debouncedSearch, sort]);

  useEffect(() => { load(); }, [load]);

  /* ── Helpers ────────────────────────────────────────────────── */
  const thumb = (p) => (p.images?.[0]) || p.image_url || null;
  const imgs  = (p) => (p.images?.length > 0 ? p.images : p.image_url ? [p.image_url] : []);
  const fmt   = (n) => `$${Number(n).toFixed(2)}`;
  const catIcon = (label) => CATS.find(c => c.label === label)?.icon || '📦';

  const openDetail = (p) => { setSelected(p); setImgIdx(0); };

  const handleCall = (p) => {
    const n = p.phone || p.enterprises?.phone_number;
    if (n) window.open(`tel:${n}`);
    else alert('No phone number listed for this business.');
  };

  const handleWA = (p) => {
    const raw = p.whatsapp || p.phone || p.enterprises?.phone_number || '';
    const n = raw.replace(/\D/g,'');
    if (!n) { alert('No WhatsApp number listed.'); return; }
    const msg = encodeURIComponent(`Hi! I found your listing for "${p.name}" on LookUp Zimbabwe. I'm interested, please let me know more.`);
    window.open(`https://wa.me/${n}?text=${msg}`, '_blank');
  };

  /* ── Render ─────────────────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-ivory flex flex-col">

      {/* ════════════════════════════════════════
          HEADER
      ════════════════════════════════════════ */}
      <header className="bg-ink sticky top-0 z-40 border-b border-ink-800">
        <div className="lu-container">
          <div className="flex items-center gap-4 py-3.5">

            {/* Logo */}
            <LookUpLogo variant="light" size={32} className="flex-shrink-0 cursor-pointer"
              onClick={() => { setSearch(''); setCategory('All'); }} />

            {/* Search */}
            <div className="flex-1 relative max-w-xl hidden sm:block">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-400 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search products, services, businesses…"
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-ink-800 border border-ink-700
                           text-white placeholder-ink-400 text-sm
                           focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent
                           transition-all duration-200"
              />
              {search && (
                <button onClick={() => setSearch('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex-1 sm:hidden" />

            {/* Nav links — desktop */}
            <nav className="hidden md:flex items-center gap-6 text-sm text-ink-300 font-medium">
              <button onClick={() => setCategory('All')} className="hover:text-gold transition-colors">Browse</button>
              <button onClick={() => navigate('/signup')} className="hover:text-gold transition-colors">List Business</button>
            </nav>

            {/* CTA button */}
            {!authLoading && (
              user
                ? <button onClick={() => navigate('/business')}
                    className="btn-gold text-sm py-2 px-5 flex-shrink-0">
                    Dashboard
                  </button>
                : <button onClick={() => navigate('/signup')}
                    className="btn-gold text-sm py-2 px-5 flex-shrink-0 hidden sm:flex">
                    Sell on LookUp
                  </button>
            )}

            {/* Mobile menu */}
            <button onClick={() => setMenuOpen(!menuOpen)}
              className="sm:hidden text-white p-1">
              <div className="space-y-1.5">
                <span className={`block w-5 h-0.5 bg-white transition-all ${menuOpen ? 'rotate-45 translate-y-2' : ''}`} />
                <span className={`block w-5 h-0.5 bg-white transition-all ${menuOpen ? 'opacity-0' : ''}`} />
                <span className={`block w-5 h-0.5 bg-white transition-all ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`} />
              </div>
            </button>
          </div>

          {/* Mobile search */}
          <div className="sm:hidden pb-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-400" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search…"
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-ink-800 border border-ink-700
                           text-white placeholder-ink-400 text-sm focus:outline-none focus:ring-2 focus:ring-gold" />
            </div>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {menuOpen && (
          <div className="sm:hidden bg-ink-900 border-t border-ink-800 px-4 py-4 space-y-3">
            {!user && (
              <button onClick={() => { navigate('/signup'); setMenuOpen(false); }}
                className="btn-gold w-full justify-center">
                Sell on LookUp
              </button>
            )}
            {user && (
              <button onClick={() => { navigate('/business'); setMenuOpen(false); }}
                className="btn-gold w-full justify-center">
                My Dashboard
              </button>
            )}
            <button onClick={() => { navigate('/login'); setMenuOpen(false); }}
              className="btn-ghost w-full justify-center text-white hover:bg-ink-700">
              Sign In
            </button>
          </div>
        )}
      </header>

      {/* ════════════════════════════════════════
          HERO
      ════════════════════════════════════════ */}
      {!debouncedSearch && category === 'All' && (
        <section className="bg-ink bg-hero-pattern text-white relative overflow-hidden">
          <div className="lu-container py-16 md:py-24 text-center relative z-10">
            <div className="inline-flex items-center gap-2 bg-gold/10 border border-gold/30 text-gold
                            text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              Zimbabwe's Premier Business Directory
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-black
                           tracking-tight mb-5 leading-[1.1]">
              Discover Amazing
              <span className="block text-gold">Products & Services</span>
            </h1>
            <p className="text-ink-300 text-lg md:text-xl max-w-2xl mx-auto mb-8 leading-relaxed">
              Browse thousands of products and services from local Zimbabwean businesses.
              Find what you need and contact the supplier directly.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button onClick={() => searchRef.current?.focus()}
                className="btn-gold text-base py-3 px-8 shadow-gold">
                <Search className="h-4 w-4" />
                Browse Listings
              </button>
              {!user && (
                <button onClick={() => navigate('/signup')}
                  className="btn-ghost text-base py-3 px-8 text-white border border-ink-600 hover:bg-ink-800">
                  List Your Business Free
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Trust badges */}
            <div className="flex flex-wrap justify-center gap-6 mt-10 text-ink-400 text-sm">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-gold" /> Trusted Businesses</span>
              <span className="flex items-center gap-1.5"><Zap className="h-4 w-4 text-gold" /> Direct Contact</span>
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-gold" /> Across Zimbabwe</span>
            </div>
          </div>

          {/* Gold bottom line */}
          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
        </section>
      )}

      {/* ════════════════════════════════════════
          CATEGORY TABS
      ════════════════════════════════════════ */}
      <div className="bg-white border-b border-ink-100 sticky top-[57px] z-30">
        <div className="lu-container">
          <div className="flex gap-1 py-2 overflow-x-auto no-scrollbar">
            {CATS.map(c => (
              <button key={c.label} onClick={() => setCategory(c.label)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium
                            transition-all duration-200 ${
                  category === c.label
                    ? 'bg-ink text-white shadow-sm'
                    : 'text-ink-500 hover:bg-ink-100 hover:text-ink'
                }`}>
                <span className="text-base leading-none">{c.icon}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════
          RESULTS BAR
      ════════════════════════════════════════ */}
      <div className="bg-white border-b border-ink-100">
        <div className="lu-container py-2.5 flex items-center justify-between gap-4">
          <p className="text-sm text-ink-500 font-medium">
            {loading ? 'Loading…' : (
              products.length === 0
                ? 'No listings found'
                : <><span className="text-ink font-bold">{products.length}</span> listing{products.length !== 1 ? 's' : ''}</>
            )}
          </p>
          <div className="flex items-center gap-3">
            {/* Sort */}
            <select value={sort} onChange={e => setSort(e.target.value)}
              className="text-sm bg-transparent border border-ink-200 rounded-lg px-2.5 py-1.5
                         text-ink-600 focus:outline-none focus:ring-2 focus:ring-gold cursor-pointer">
              {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {/* View toggle */}
            <div className="flex gap-0.5 bg-ink-100 rounded-lg p-1">
              <button onClick={() => setView('grid')}
                className={`p-1.5 rounded-md transition-colors ${view==='grid' ? 'bg-white shadow-sm text-ink' : 'text-ink-400'}`}>
                <Grid3X3 className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => setView('list')}
                className={`p-1.5 rounded-md transition-colors ${view==='list' ? 'bg-white shadow-sm text-ink' : 'text-ink-400'}`}>
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════
          LISTINGS
      ════════════════════════════════════════ */}
      <main className="lu-container py-6 flex-1">

        {/* Loading skeletons */}
        {loading ? (
          <div className={view === 'grid'
            ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
            : "space-y-3"}>
            {Array.from({length: 10}).map((_,i) => (
              view === 'grid'
                ? <div key={i} className="bg-white rounded-2xl overflow-hidden border border-ink-100">
                    <div className="skeleton aspect-square" />
                    <div className="p-3 space-y-2">
                      <div className="skeleton h-3.5 w-3/4 rounded" />
                      <div className="skeleton h-3 w-1/2 rounded" />
                      <div className="skeleton h-5 w-1/3 rounded" />
                    </div>
                  </div>
                : <div key={i} className="bg-white rounded-2xl border border-ink-100 p-4 flex gap-4">
                    <div className="skeleton w-20 h-20 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-4 w-2/3 rounded" />
                      <div className="skeleton h-3 w-1/2 rounded" />
                      <div className="skeleton h-5 w-1/4 rounded" />
                    </div>
                  </div>
            ))}
          </div>

        ) : products.length === 0 ? (
          /* Empty state */
          <div className="text-center py-24">
            <div className="w-20 h-20 bg-gold-100 rounded-full flex items-center justify-center mx-auto mb-5">
              <Store className="h-9 w-9 text-gold" />
            </div>
            <h3 className="text-2xl font-display font-bold text-ink mb-2">
              {debouncedSearch ? `No results for "${debouncedSearch}"` : 'No listings here yet'}
            </h3>
            <p className="text-ink-400 mb-8 max-w-sm mx-auto">
              {debouncedSearch
                ? 'Try different keywords or browse all categories.'
                : 'Be the first business to list in this category.'}
            </p>
            {debouncedSearch
              ? <button onClick={() => { setSearch(''); setCategory('All'); }} className="btn-gold">
                  Clear Search
                </button>
              : !user && (
                  <button onClick={() => navigate('/signup')} className="btn-gold">
                    <Store className="h-4 w-4" /> List Your Business Free
                  </button>
                )
            }
          </div>

        ) : view === 'grid' ? (
          /* ── GRID VIEW ── */
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 animate-fade-in">
            {products.map(p => (
              <article key={p.id} onClick={() => openDetail(p)}
                className="listing-card border border-ink-100">
                {/* Image */}
                <div className="relative aspect-square bg-ink-50 overflow-hidden">
                  {thumb(p)
                    ? <img src={thumb(p)} alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    : <div className="w-full h-full flex items-center justify-center text-5xl">{catIcon(p.category)}</div>
                  }
                  {/* Category badge */}
                  {p.category && p.category !== 'Other' && (
                    <span className="absolute top-2 left-2 badge-gray text-[10px]">{p.category}</span>
                  )}
                  {/* Multiple images indicator */}
                  {imgs(p).length > 1 && (
                    <span className="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-full font-medium">
                      +{imgs(p).length - 1}
                    </span>
                  )}
                  {/* Hover action buttons */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent
                                  p-2.5 flex gap-2 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
                    <button onClick={e=>{e.stopPropagation();handleCall(p)}}
                      className="flex-1 flex items-center justify-center gap-1 bg-white text-ink text-xs font-semibold
                                 py-1.5 rounded-lg hover:bg-gold hover:text-ink transition-colors">
                      <Phone className="h-3 w-3" /> Call
                    </button>
                    <button onClick={e=>{e.stopPropagation();handleWA(p)}}
                      className="flex-1 flex items-center justify-center gap-1 bg-green-500 text-white text-xs font-semibold
                                 py-1.5 rounded-lg hover:bg-green-600 transition-colors">
                      <MessageCircle className="h-3 w-3" /> WhatsApp
                    </button>
                  </div>
                </div>
                {/* Info */}
                <div className="p-3">
                  <h3 className="font-semibold text-sm text-ink leading-tight truncate">{p.name}</h3>
                  {p.enterprises?.business_name && (
                    <p className="text-xs text-ink-400 truncate mt-0.5 flex items-center gap-1">
                      <Store className="h-2.5 w-2.5 flex-shrink-0" />
                      {p.enterprises.business_name}
                    </p>
                  )}
                  <p className="text-base font-black text-gold mt-1.5 tracking-tight">{fmt(p.price)}</p>
                </div>
              </article>
            ))}
          </div>

        ) : (
          /* ── LIST VIEW ── */
          <div className="space-y-3 animate-fade-in">
            {products.map(p => (
              <article key={p.id} onClick={() => openDetail(p)}
                className="listing-card flex overflow-hidden border border-ink-100">
                <div className="w-28 h-28 bg-ink-50 flex-shrink-0 overflow-hidden">
                  {thumb(p)
                    ? <img src={thumb(p)} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    : <div className="w-full h-full flex items-center justify-center text-4xl">{catIcon(p.category)}</div>
                  }
                </div>
                <div className="flex-1 min-w-0 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-ink truncate leading-tight">{p.name}</h3>
                      {p.enterprises?.business_name && (
                        <p className="text-xs text-ink-400 mt-0.5 flex items-center gap-1">
                          <Store className="h-3 w-3" /> {p.enterprises.business_name}
                        </p>
                      )}
                      {p.description && (
                        <p className="text-sm text-ink-400 mt-1 line-clamp-1">{p.description}</p>
                      )}
                      {p.category && <span className="badge-gray mt-1.5 inline-block">{p.category}</span>}
                    </div>
                    <p className="text-xl font-black text-gold flex-shrink-0">{fmt(p.price)}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2 justify-center px-3 py-4 bg-ink-50 border-l border-ink-100">
                  <button onClick={e=>{e.stopPropagation();handleCall(p)}}
                    className="p-2.5 bg-white rounded-xl border border-ink-200 hover:border-gold hover:bg-gold-50 transition-colors group/btn">
                    <Phone className="h-4 w-4 text-ink-500 group-hover/btn:text-gold" />
                  </button>
                  <button onClick={e=>{e.stopPropagation();handleWA(p)}}
                    className="p-2.5 bg-green-500 rounded-xl hover:bg-green-600 transition-colors">
                    <MessageCircle className="h-4 w-4 text-white" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Bottom CTA for visitors */}
        {!loading && !user && products.length > 0 && (
          <div className="mt-14 bg-ink rounded-3xl p-8 md:p-12 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-hero-pattern opacity-50" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 badge-gold mb-4">
                <Sparkles className="h-3.5 w-3.5" /> It's completely free
              </div>
              <h3 className="text-2xl md:text-3xl font-display font-black text-white mb-3">
                Ready to grow your business?
              </h3>
              <p className="text-ink-300 mb-7 max-w-md mx-auto">
                Join thousands of Zimbabwean businesses already connecting with customers on LookUp.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button onClick={() => navigate('/signup')} className="btn-gold py-3 px-8 shadow-gold">
                  Create Your Business Listing
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button onClick={() => navigate('/login')} className="btn-ghost text-white border border-ink-600 hover:bg-ink-800 py-3 px-6">
                  I already have an account
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ════════════════════════════════════════
          FOOTER
      ════════════════════════════════════════ */}
      <footer className="bg-ink border-t border-ink-800 mt-auto">
        <div className="lu-container py-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <LookUpLogo variant="light" size={28} />
              <p className="text-ink-400 text-sm mt-2">Discover. Connect. Grow.</p>
              <p className="text-ink-400 text-xs mt-1">Zimbabwe's Business Directory & Marketplace</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 text-sm text-ink-400">
              <button onClick={() => navigate('/signup')} className="hover:text-gold transition-colors">List Your Business</button>
              <button onClick={() => navigate('/login')} className="hover:text-gold transition-colors">Business Login</button>
              <span className="text-ink-600">© {new Date().getFullYear()} LookUp Zimbabwe</span>
            </div>
          </div>
        </div>
      </footer>

      {/* ════════════════════════════════════════
          PRODUCT DETAIL MODAL
      ════════════════════════════════════════ */}
      {selected && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => setSelected(null)}>
          <div
            className="bg-white w-full sm:max-w-xl sm:rounded-3xl overflow-hidden max-h-[96vh] flex flex-col animate-scale-in"
            onClick={e => e.stopPropagation()}>

            {/* Image gallery */}
            <div className="relative bg-ink-50 overflow-hidden" style={{aspectRatio:'4/3'}}>
              {imgs(selected).length > 0
                ? <img key={imgIdx} src={imgs(selected)[imgIdx]} alt={selected.name}
                    className="w-full h-full object-cover animate-fade-in" />
                : <div className="w-full h-full flex items-center justify-center text-9xl bg-gradient-to-br from-ink-50 to-ink-100">
                    {catIcon(selected.category)}
                  </div>
              }
              {/* Close button */}
              <button onClick={() => setSelected(null)}
                className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center
                           bg-black/50 hover:bg-black/70 text-white rounded-full backdrop-blur-sm transition-colors">
                <X className="h-5 w-5" />
              </button>
              {/* Image dots */}
              {imgs(selected).length > 1 && (
                <>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {imgs(selected).map((_,i) => (
                      <button key={i} onClick={() => setImgIdx(i)}
                        className={`rounded-full transition-all ${i===imgIdx ? 'w-5 h-2 bg-white' : 'w-2 h-2 bg-white/50'}`} />
                    ))}
                  </div>
                  {/* Thumbnails */}
                  <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {imgs(selected).map((img,i) => (
                      <button key={i} onClick={() => setImgIdx(i)}
                        className={`w-10 h-10 rounded-lg overflow-hidden border-2 transition-all ${i===imgIdx ? 'border-gold scale-110' : 'border-white/50 opacity-60'}`}>
                        <img src={img} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {/* Price chip */}
              <div className="absolute top-3 left-3 bg-ink text-gold font-black px-3 py-1.5 rounded-full text-base">
                {fmt(selected.price)}
              </div>
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 p-5 space-y-4">
              {/* Title + category */}
              <div>
                <h2 className="text-2xl font-display font-black text-ink leading-tight">{selected.name}</h2>
                {selected.category && (
                  <span className="badge-gold mt-2 inline-flex">{catIcon(selected.category)} {selected.category}</span>
                )}
              </div>

              {/* Description */}
              {selected.description && (
                <p className="text-ink-500 text-sm leading-relaxed bg-ink-50 rounded-2xl p-4">
                  {selected.description}
                </p>
              )}

              {/* Business card */}
              {selected.enterprises && (
                <div className="flex items-center gap-3 bg-ink-50 rounded-2xl p-4 border border-ink-100">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-black text-xl flex-shrink-0"
                    style={{ background: selected.enterprises.theme_color || '#101010' }}>
                    {selected.enterprises.business_name?.[0]?.toUpperCase() || 'B'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink leading-tight">{selected.enterprises.business_name}</p>
                    {selected.enterprises.tagline && <p className="text-xs text-ink-400 truncate">{selected.enterprises.tagline}</p>}
                    {selected.enterprises.address && (
                      <p className="text-xs text-ink-400 mt-0.5 flex items-center gap-1">
                        <MapPin className="h-3 w-3 flex-shrink-0" /> {selected.enterprises.address}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 text-ink-300 flex-shrink-0" />
                </div>
              )}

              {/* Contact buttons */}
              <div className="grid grid-cols-2 gap-3 pb-2">
                <button onClick={() => handleCall(selected)}
                  className="flex items-center justify-center gap-2.5 bg-ink hover:bg-ink-800
                             text-white font-bold py-4 rounded-2xl transition-colors shadow-dark">
                  <Phone className="h-5 w-5" />
                  Call Now
                </button>
                <button onClick={() => handleWA(selected)}
                  className="flex items-center justify-center gap-2.5 bg-green-500 hover:bg-green-600
                             text-white font-bold py-4 rounded-2xl transition-colors">
                  <MessageCircle className="h-5 w-5" />
                  WhatsApp
                </button>
              </div>

              <p className="text-center text-xs text-ink-400 pb-1">
                Contact the seller directly. All transactions happen outside LookUp.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
