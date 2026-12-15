import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import db from '@/services/db';
import { v4 as uuidv4 } from 'uuid';
import { ChevronLeft, Plus, Users, Shield, UserCheck, Trash2, Copy, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import logo from '@/assets/logo.png';

const roleMeta = {
  cashier: { label: 'Cashier',  color: 'bg-blue-100 text-blue-700',   icon: '🧾', desc: 'Create receipts only' },
  manager: { label: 'Manager',  color: 'bg-purple-100 text-purple-700', icon: '📊', desc: 'Full access except settings' },
};

const StaffManagement = () => {
  const navigate  = useNavigate();
  const { enterprise } = useAuth();
  const { toast } = useToast();

  const [staff,    setStaff]    = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [showAdd,  setShowAdd]  = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [copied,   setCopied]   = useState('');
  const [form,     setForm]     = useState({ name: '', email: '', phone_number: '', role: 'cashier' });
  const [errors,   setErrors]   = useState({});

  useEffect(() => { if (enterprise) load(); }, [enterprise]);

  const load = async () => {
    setLoading(true);
    try {
      // Try local first
      let local = await db.staff_members
        .where('enterprise_id').equals(enterprise.id).toArray().catch(() => []);
      setStaff(local);
      // Then pull from Supabase
      const { data } = await supabase.from('staff_members').select('*').eq('enterprise_id', enterprise.id);
      if (data) {
        await db.staff_members.bulkPut(data);
        setStaff(data);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.email.trim() && !form.phone_number.trim()) errs.contact = 'Enter email or phone';
    setErrors(errs);
    return !Object.keys(errs).length;
  };

  const handleInvite = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const id    = uuidv4();
      const token = uuidv4().replace(/-/g,'').substring(0,16);
      const now   = new Date();
      const record = {
        id,
        enterprise_id: enterprise.id,
        name: form.name.trim(),
        email: form.email.trim() || null,
        phone_number: form.phone_number.trim() || null,
        role: form.role,
        is_active: true,
        invite_token: token,
        invited_at: now.toISOString(),
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      };
      // Push to Supabase first (needs auth)
      const { error } = await supabase.from('staff_members').insert(record);
      if (error) throw error;
      await db.staff_members.add(record);
      toast({ title: `${form.name} invited`, description: 'Share the invite link with them.' });
      setShowAdd(false);
      setForm({ name: '', email: '', phone_number: '', role: 'cashier' });
      load();
    } catch (err) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const handleDeactivate = async (member) => {
    if (!confirm(`Deactivate ${member.name}? They will lose access.`)) return;
    await supabase.from('staff_members').update({ is_active: false }).eq('id', member.id);
    await db.staff_members.update(member.id, { is_active: false });
    load();
    toast({ title: `${member.name} deactivated` });
  };

  const handleDelete = async (member) => {
    if (!confirm(`Remove ${member.name} permanently?`)) return;
    await supabase.from('staff_members').delete().eq('id', member.id);
    await db.staff_members.delete(member.id);
    setStaff(s => s.filter(x => x.id !== member.id));
    toast({ title: `${member.name} removed` });
  };

  const copyInviteLink = (token, name) => {
    const link = `${window.location.origin}/staff-join?token=${token}`;
    navigator.clipboard.writeText(link);
    setCopied(token);
    setTimeout(() => setCopied(''), 2000);
    toast({ title: 'Link copied', description: `Share this link with ${name}` });
  };

  const activeStaff   = staff.filter(s => s.is_active);
  const inactiveStaff = staff.filter(s => !s.is_active);

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')}
              className="h-10 w-10 flex items-center justify-center rounded-md border border-border hover:bg-muted">
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <img src={logo} alt="" className="h-10 w-10 rounded" />
            <div>
              <h1 className="text-xl font-bold">Staff</h1>
              <p className="text-sm text-muted-foreground">{activeStaff.length} active members</p>
            </div>
          </div>
          <Button onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4 mr-1" /> Invite Staff
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-5 space-y-4 max-w-2xl">
        {/* Role info cards */}
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(roleMeta).map(([key, meta]) => (
            <Card key={key} className="border-2">
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xl">{meta.icon}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${meta.color}`}>{meta.label}</span>
                </div>
                <p className="text-xs text-muted-foreground">{meta.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-16">
            <div className="animate-spin h-10 w-10 border-b-2 border-primary rounded-full mx-auto" />
          </div>
        ) : staff.length === 0 ? (
          <div className="text-center py-16">
            <Users className="h-14 w-14 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-lg font-semibold">No staff yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Invite your cashiers and managers.</p>
            <Button onClick={() => setShowAdd(true)} className="mt-4">
              <Plus className="h-4 w-4 mr-1" /> Invite First Staff
            </Button>
          </div>
        ) : (
          <>
            {activeStaff.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Active</h2>
                {activeStaff.map(member => (
                  <Card key={member.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                            {member.name[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold">{member.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {member.email || member.phone_number || 'No contact info'}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${roleMeta[member.role]?.color || 'bg-muted text-muted-foreground'}`}>
                                {roleMeta[member.role]?.label || member.role}
                              </span>
                              {member.joined_at ? (
                                <span className="flex items-center gap-1 text-xs text-green-600">
                                  <UserCheck className="h-3 w-3" /> Joined
                                </span>
                              ) : (
                                <span className="text-xs text-orange-500">Invite pending</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          {!member.joined_at && member.invite_token && (
                            <button onClick={() => copyInviteLink(member.invite_token, member.name)}
                              className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Copy invite link">
                              {copied === member.invite_token
                                ? <CheckCircle className="h-4 w-4 text-green-500" />
                                : <Copy className="h-4 w-4" />}
                            </button>
                          )}
                          <button onClick={() => handleDeactivate(member)}
                            className="p-2 rounded-md hover:bg-orange-50 text-muted-foreground hover:text-orange-600"
                            title="Deactivate">
                            <Shield className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleDelete(member)}
                            className="p-2 rounded-md hover:bg-red-50 text-muted-foreground hover:text-destructive"
                            title="Remove">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {inactiveStaff.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Inactive</h2>
                {inactiveStaff.map(member => (
                  <Card key={member.id} className="opacity-60">
                    <CardContent className="p-4 flex items-center justify-between">
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{member.role} · Deactivated</p>
                      </div>
                      <button onClick={() => handleDelete(member)}
                        className="p-2 hover:bg-red-50 rounded-md text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Invite Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Invite Staff Member</h2>
                <button onClick={() => setShowAdd(false)} className="text-muted-foreground text-2xl">×</button>
              </div>

              <div>
                <Label>Full Name *</Label>
                <Input value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))}
                  placeholder="e.g. Tendai Moyo"
                  className={errors.name?'border-red-400':''}/>
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
              </div>

              <div>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f=>({...f,email:e.target.value}))}
                  placeholder="email@example.com"/>
              </div>

              <div>
                <Label>Phone Number</Label>
                <Input value={form.phone_number} onChange={e => setForm(f=>({...f,phone_number:e.target.value}))}
                  placeholder="+263771234567"/>
                {errors.contact && <p className="text-xs text-red-500 mt-1">{errors.contact}</p>}
              </div>

              <div>
                <Label>Role</Label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {Object.entries(roleMeta).map(([key, meta]) => (
                    <button key={key} type="button"
                      onClick={() => setForm(f=>({...f,role:key}))}
                      className={`p-3 rounded-lg border-2 text-left transition-all ${
                        form.role===key ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'
                      }`}>
                      <div className="text-xl mb-0.5">{meta.icon}</div>
                      <p className="font-semibold text-sm">{meta.label}</p>
                      <p className="text-xs text-muted-foreground">{meta.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                📨 An invite link will be generated. Share it with the staff member so they can join.
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setShowAdd(false)} className="flex-1">Cancel</Button>
                <Button onClick={handleInvite} disabled={saving} className="flex-1">
                  {saving ? 'Sending…' : 'Send Invite'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default StaffManagement;
