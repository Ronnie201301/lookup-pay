import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import db from '@/services/db';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/integrations/supabase/client';
import { queryOptimizer } from '@/services/queryOptimizer';
import { ChevronLeft, Plus, Trash2, TrendingDown, Calendar, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import logo from '@/assets/logo.png';

const EXPENSE_CATEGORIES = [
  'Stock / Inventory', 'Rent', 'Salaries', 'Transport',
  'Utilities', 'Marketing', 'Repairs', 'Equipment',
  'Packaging', 'Communication', 'General',
];

const ExpenseList = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const { fmt } = useCurrency();
  const { toast } = useToast();

  const [expenses, setExpenses]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [showAdd, setShowAdd]         = useState(false);
  const [saving, setSaving]           = useState(false);
  const [dateFilter, setDateFilter]   = useState('month'); // today|week|month|all
  const [form, setForm]               = useState({
    description: '', amount: '', category: 'General',
    payment_method: 'cash', expense_date: new Date().toISOString().split('T')[0], notes: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => { if (enterprise) loadExpenses(); }, [enterprise, dateFilter]);

  const getRange = () => {
    const now = new Date();
    if (dateFilter === 'today') {
      const s = new Date(now); s.setHours(0,0,0,0);
      return { start: s, end: now };
    }
    if (dateFilter === 'week') {
      const s = new Date(now); s.setDate(now.getDate() - 7);
      return { start: s, end: now };
    }
    if (dateFilter === 'month') {
      const s = new Date(now); s.setDate(now.getDate() - 30);
      return { start: s, end: now };
    }
    return null;
  };

  const loadExpenses = async () => {
    setLoading(true);
    try {
      let all = await db.expenses
        .where('enterprise_id').equals(enterprise.id).toArray();
      const range = getRange();
      if (range) {
        all = all.filter(e => {
          const d = new Date(e.expense_date);
          return d >= range.start && d <= range.end;
        });
      }
      all.sort((a,b) => new Date(b.expense_date) - new Date(a.expense_date));
      setExpenses(all);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const validate = () => {
    const errs = {};
    if (!form.description.trim()) errs.description = 'Description is required';
    if (!form.amount || +form.amount <= 0) errs.amount = 'Enter a valid amount';
    if (!form.expense_date) errs.expense_date = 'Date is required';
    setErrors(errs);
    return !Object.keys(errs).length;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const id  = uuidv4();
      const now = new Date();
      const record = {
        id,
        enterprise_id: enterprise.id,
        description: form.description.trim(),
        amount: parseFloat(form.amount),
        category: form.category,
        payment_method: form.payment_method,
        expense_date: form.expense_date,
        notes: form.notes.trim() || null,
        version: 1,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      };
      await db.expenses.add(record);
      await db.sync_queue.add({
        table_name: 'expenses', record_id: id,
        operation: 'create', data: record, created_at: now,
      });
      // Best-effort Supabase push
      try { await supabase.from('expenses').insert(record); } catch (_) {}
      toast({ title: 'Expense recorded' });
      setShowAdd(false);
      setForm({ description: '', amount: '', category: 'General', payment_method: 'cash',
                expense_date: new Date().toISOString().split('T')[0], notes: '' });
      loadExpenses();
    } catch (err) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const handleDelete = async (expense) => {
    if (!confirm(`Delete "${expense.description}"?`)) return;
    await db.expenses.delete(expense.id);
    await db.sync_queue.add({
      table_name: 'expenses', record_id: expense.id,
      operation: 'delete', data: { id: expense.id }, created_at: new Date(),
    });
    try { await supabase.from('expenses').delete().eq('id', expense.id); } catch (_) {}
    loadExpenses();
  };

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);

  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

  const FilterBtn = ({ v, label }) => (
    <button
      onClick={() => setDateFilter(v)}
      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
        dateFilter === v ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
      }`}
    >{label}</button>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')}
              className="h-10 w-10 flex items-center justify-center rounded-md border border-border hover:bg-muted">
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <img src={logo} alt="" className="h-10 w-10 rounded" />
            <div>
              <h1 className="text-xl font-bold">Expenses</h1>
              <p className="text-sm text-muted-foreground">{expenses.length} records</p>
            </div>
          </div>
          <Button onClick={() => setShowAdd(true)} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
            <Plus className="h-4 w-4 mr-1" /> Add Expense
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-5 space-y-4">
        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          <FilterBtn v="today" label="Today" />
          <FilterBtn v="week"  label="This Week" />
          <FilterBtn v="month" label="30 Days" />
          <FilterBtn v="all"   label="All Time" />
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Card className="col-span-2 md:col-span-1">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <TrendingDown className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Spent</p>
                <p className="text-2xl font-bold text-destructive">{fmt(totalSpent)}</p>
              </div>
            </CardContent>
          </Card>
          {Object.entries(byCategory).slice(0,4).map(([cat, amt]) => (
            <Card key={cat}>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground truncate">{cat}</p>
                <p className="text-lg font-bold">{fmt(amt)}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Expense list */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin h-10 w-10 border-b-2 border-primary rounded-full mx-auto" />
          </div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-16">
            <TrendingDown className="h-14 w-14 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-lg font-semibold">No expenses recorded</h3>
            <p className="text-muted-foreground text-sm mt-1">Track what you spend to understand your profit.</p>
            <Button onClick={() => setShowAdd(true)} className="mt-4">
              <Plus className="h-4 w-4 mr-1" /> Record First Expense
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {expenses.map(e => (
              <Card key={e.id}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 rounded-full bg-destructive/10 flex-shrink-0">
                    <Tag className="h-4 w-4 text-destructive" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{e.description}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                      <span className="bg-muted px-1.5 py-0.5 rounded">{e.category}</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(e.expense_date).toLocaleDateString()}
                      </span>
                      <span className="capitalize">{e.payment_method}</span>
                    </div>
                    {e.notes && <p className="text-xs text-muted-foreground mt-0.5 truncate">{e.notes}</p>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-destructive">{fmt(e.amount)}</p>
                    <button onClick={() => handleDelete(e)} className="text-muted-foreground hover:text-destructive mt-1">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add Expense Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto">
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Record Expense</h2>
                <button onClick={() => setShowAdd(false)} className="text-muted-foreground hover:text-foreground text-2xl">×</button>
              </div>

              <div>
                <Label>Description *</Label>
                <Input value={form.description}
                  onChange={e => setForm(f=>({...f,description:e.target.value}))}
                  placeholder="e.g. Bought 50 bags cement"
                  className={errors.description?'border-red-400':''}/>
                {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Amount *</Label>
                  <Input type="number" step="0.01" min="0" value={form.amount}
                    onChange={e => setForm(f=>({...f,amount:e.target.value}))}
                    placeholder="0.00"
                    className={errors.amount?'border-red-400':''}/>
                  {errors.amount && <p className="text-xs text-red-500 mt-1">{errors.amount}</p>}
                </div>
                <div>
                  <Label>Date *</Label>
                  <Input type="date" value={form.expense_date}
                    onChange={e => setForm(f=>({...f,expense_date:e.target.value}))}
                    className={errors.expense_date?'border-red-400':''}/>
                </div>
              </div>

              <div>
                <Label>Category</Label>
                <select value={form.category}
                  onChange={e => setForm(f=>({...f,category:e.target.value}))}
                  className="w-full mt-1 p-2 border border-border rounded-md bg-background text-foreground">
                  {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <Label>Paid With</Label>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {['cash','ecocash','bank'].map(m => (
                    <button key={m} type="button"
                      onClick={() => setForm(f=>({...f,payment_method:m}))}
                      className={`p-2 rounded-lg border-2 text-sm capitalize transition-all ${
                        form.payment_method===m ? 'border-primary bg-primary/10' : 'border-border'
                      }`}>
                      {m === 'cash' ? '💵' : m === 'ecocash' ? '📱' : '🏦'} {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label>Notes (optional)</Label>
                <Input value={form.notes}
                  onChange={e => setForm(f=>({...f,notes:e.target.value}))}
                  placeholder="Additional details…"/>
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setShowAdd(false)} className="flex-1">Cancel</Button>
                <Button onClick={handleSave} disabled={saving} className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                  {saving ? 'Saving…' : 'Record Expense'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default ExpenseList;
