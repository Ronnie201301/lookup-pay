import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { CURRENCIES } from '@/utils/currencyUtils';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import LookUpLogo from '@/components/LookUpLogo';

const THEME_COLORS = [
  { name: 'Blue',    hex: '#3B82F6' },
  { name: 'Green',   hex: '#10B981' },
  { name: 'Purple',  hex: '#8B5CF6' },
  { name: 'Orange',  hex: '#F59E0B' },
  { name: 'Red',     hex: '#EF4444' },
  { name: 'Cyan',    hex: '#06B6D4' },
  { name: 'Pink',    hex: '#EC4899' },
  { name: 'Teal',    hex: '#14B8A6' },
];

const Settings = () => {
  const navigate  = useNavigate();
  const { enterprise, updateEnterpriseSettings, refreshEnterprise } = useAuth();
  const { toast } = useToast();

  const [form, setForm] = useState({
    business_name: enterprise?.business_name || '',
    tagline:       enterprise?.tagline || '',
    address:       enterprise?.address || '',
    currency:      enterprise?.currency || 'USD',
    theme_color:   enterprise?.theme_color || '#3B82F6',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateEnterpriseSettings(form);
      await refreshEnterprise();
      toast({ title: 'Settings saved ✅' });
      navigate('/business');
    } catch (err) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory">
      <header className="bg-ink border-b border-ink-800 sticky top-0 z-10">
        <div className="lu-container py-4 flex items-center gap-4">
          <button onClick={() => navigate('/business')}
            className="flex items-center gap-2 text-ink-400 hover:text-gold text-sm font-medium transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <LookUpLogo variant="light" size={24} />
          <h1 className="text-white font-bold ml-2">Business Settings</h1>
        </div>
      </header>

      <div className="lu-container py-6 max-w-lg space-y-5">

        {/* Business info */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-bold text-base">Business Info</h2>
            <div>
              <Label>Business Name</Label>
              <Input value={form.business_name}
                onChange={e => setForm(f=>({...f,business_name:e.target.value}))}
                placeholder="Your business name" className="mt-1"/>
            </div>
            <div>
              <Label>Tagline</Label>
              <Input value={form.tagline}
                onChange={e => setForm(f=>({...f,tagline:e.target.value}))}
                placeholder="Your business motto" className="mt-1"/>
            </div>
            <div>
              <Label>Address</Label>
              <Input value={form.address}
                onChange={e => setForm(f=>({...f,address:e.target.value}))}
                placeholder="Business address" className="mt-1"/>
            </div>
          </CardContent>
        </Card>

        {/* Currency */}
        <Card>
          <CardContent className="p-5 space-y-3">
            <h2 className="font-bold text-base">Currency</h2>
            <p className="text-sm text-muted-foreground">All prices and receipts will use this currency.</p>
            <div className="grid grid-cols-2 gap-2">
              {CURRENCIES.map(c => (
                <button key={c.code} type="button"
                  onClick={() => setForm(f=>({...f,currency:c.code}))}
                  className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                    form.currency===c.code ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30'
                  }`}>
                  <span className="text-lg font-bold w-8 text-center text-primary">{c.symbol}</span>
                  <div className="text-left">
                    <p className="font-semibold text-sm">{c.code}</p>
                    <p className="text-xs text-muted-foreground leading-none">{c.name}</p>
                  </div>
                  {form.currency===c.code && <Check className="h-4 w-4 text-primary ml-auto" />}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Theme color */}
        <Card>
          <CardContent className="p-5 space-y-3">
            <h2 className="font-bold text-base">Brand Color</h2>
            <p className="text-sm text-muted-foreground">Used on receipts, invoices, and the dashboard header.</p>
            <div className="grid grid-cols-4 gap-3">
              {THEME_COLORS.map(c => (
                <button key={c.hex} type="button"
                  onClick={() => setForm(f=>({...f,theme_color:c.hex}))}
                  className="flex flex-col items-center gap-1">
                  <div className="w-12 h-12 rounded-xl shadow-sm border-4 transition-all flex items-center justify-center"
                    style={{
                      backgroundColor: c.hex,
                      borderColor: form.theme_color===c.hex ? c.hex : 'transparent',
                      outline: form.theme_color===c.hex ? `3px solid ${c.hex}` : '3px solid transparent',
                      outlineOffset: '2px',
                    }}>
                    {form.theme_color===c.hex && <Check className="h-5 w-5 text-white" />}
                  </div>
                  <span className="text-xs text-muted-foreground">{c.name}</span>
                </button>
              ))}
            </div>
            {/* Custom hex input */}
            <div className="flex items-center gap-2 mt-2">
              <div className="w-8 h-8 rounded-lg border border-border" style={{ backgroundColor: form.theme_color }} />
              <Input value={form.theme_color}
                onChange={e => setForm(f=>({...f,theme_color:e.target.value}))}
                placeholder="#3B82F6" className="font-mono text-sm w-32"/>
              <span className="text-xs text-muted-foreground">Custom hex</span>
            </div>
          </CardContent>
        </Card>

        <button onClick={handleSave} disabled={saving} className="btn-gold w-full justify-center py-3 shadow-gold disabled:opacity-60">
          {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : 'Save Settings'}
        </button>
      </div>
    </div>
  );
};

export default Settings;
