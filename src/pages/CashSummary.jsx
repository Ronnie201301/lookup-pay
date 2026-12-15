import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import db from '@/services/db';
import { ChevronLeft, TrendingUp, TrendingDown, DollarSign, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import logo from '@/assets/logo.png';

const CashSummary = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const { fmt } = useCurrency();

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [receipts,  setReceipts]  = useState([]);
  const [expenses,  setExpenses]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [expanded,  setExpanded]  = useState({}); // payment method expand state

  useEffect(() => { if (enterprise) load(); }, [enterprise, selectedDate]);

  const load = async () => {
    setLoading(true);
    try {
      const start = new Date(selectedDate); start.setHours(0,0,0,0);
      const end   = new Date(selectedDate); end.setHours(23,59,59,999);

      const [recs, exps] = await Promise.all([
        db.receipts.where('enterprise_id').equals(enterprise.id)
          .filter(r => r.status === 'completed' && new Date(r.created_at) >= start && new Date(r.created_at) <= end)
          .toArray(),
        db.expenses.where('enterprise_id').equals(enterprise.id)
          .filter(e => e.expense_date === selectedDate)
          .toArray().catch(() => []),
      ]);

      setReceipts(recs);
      setExpenses(exps);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  // Group receipts by payment method
  const paymentGroups = receipts.reduce((acc, r) => {
    const key = r.payment_method_type || 'other';
    if (!acc[key]) acc[key] = { label: r.payment_method_label || key, total: 0, receipts: [] };
    acc[key].total += r.total_amount;
    acc[key].receipts.push(r);
    return acc;
  }, {});

  const totalIncome   = receipts.reduce((s,r) => s + r.total_amount, 0);
  const totalExpenses = expenses.reduce((s,e) => s + e.amount, 0);
  const netProfit     = totalIncome - totalExpenses;

  const paymentIcons = { cash:'💵', ecocash:'📱', bank:'🏦', one_money:'💳' };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-primary text-primary-foreground sticky top-0 z-10 shadow-lg">
        <div className="container mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')}
            className="h-10 w-10 flex items-center justify-center rounded-lg bg-primary-foreground/10 hover:bg-primary-foreground/20">
            <ChevronLeft className="h-6 w-6 stroke-[3]" />
          </button>
          <img src={logo} alt="" className="h-10 w-10 rounded-lg" />
          <div>
            <h1 className="text-xl font-bold">Daily Cash Summary</h1>
            <p className="text-xs opacity-80">End-of-day reconciliation</p>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-5 space-y-4 max-w-2xl">
        {/* Date picker */}
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <label className="text-sm font-medium text-muted-foreground">Date</label>
            <input type="date" value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="flex-1 p-2 border border-border rounded-lg bg-background text-foreground"/>
            <button onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
              className="text-sm text-primary font-medium hover:underline">Today</button>
          </CardContent>
        </Card>

        {loading ? (
          <div className="text-center py-16">
            <div className="animate-spin h-10 w-10 border-b-2 border-primary rounded-full mx-auto" />
          </div>
        ) : (
          <>
            {/* Summary headline */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="bg-green-50 border-green-200">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    <span className="text-xs font-medium text-green-700">Income</span>
                  </div>
                  <p className="text-xl font-bold text-green-700">{fmt(totalIncome)}</p>
                  <p className="text-xs text-green-600 mt-0.5">{receipts.length} receipts</p>
                </CardContent>
              </Card>

              <Card className="bg-red-50 border-red-200">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingDown className="h-4 w-4 text-red-600" />
                    <span className="text-xs font-medium text-red-700">Expenses</span>
                  </div>
                  <p className="text-xl font-bold text-red-700">{fmt(totalExpenses)}</p>
                  <p className="text-xs text-red-600 mt-0.5">{expenses.length} records</p>
                </CardContent>
              </Card>

              <Card className={`border-2 ${netProfit >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-orange-50 border-orange-200'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <DollarSign className={`h-4 w-4 ${netProfit >= 0 ? 'text-blue-600' : 'text-orange-600'}`} />
                    <span className={`text-xs font-medium ${netProfit >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>Net</span>
                  </div>
                  <p className={`text-xl font-bold ${netProfit >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>{fmt(netProfit)}</p>
                  <p className={`text-xs mt-0.5 ${netProfit >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                    {netProfit >= 0 ? 'Profit' : 'Loss'}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Payment method breakdown */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <h2 className="font-bold text-base">Income by Payment Method</h2>
                {Object.keys(paymentGroups).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sales on this date.</p>
                ) : (
                  Object.entries(paymentGroups).map(([key, group]) => (
                    <div key={key} className="border border-border rounded-lg overflow-hidden">
                      <button
                        onClick={() => setExpanded(p => ({...p, [key]: !p[key]}))}
                        className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{paymentIcons[key] || '💰'}</span>
                          <div className="text-left">
                            <p className="font-semibold capitalize">{group.label}</p>
                            <p className="text-xs text-muted-foreground">{group.receipts.length} transactions</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-green-600">{fmt(group.total)}</p>
                          {expanded[key] ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </div>
                      </button>
                      {expanded[key] && (
                        <div className="border-t border-border bg-muted/20 px-3 pb-2 space-y-1 pt-2">
                          {group.receipts.map(r => (
                            <div key={r.id} className="flex justify-between text-sm py-1 border-b border-border/50 last:border-0">
                              <div className="flex items-center gap-2">
                                <FileText className="h-3 w-3 text-muted-foreground" />
                                <span>{r.receipt_number}</span>
                                {r.customer_name && <span className="text-muted-foreground">· {r.customer_name}</span>}
                              </div>
                              <span className="font-medium">{fmt(r.total_amount)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Expenses breakdown */}
            {expenses.length > 0 && (
              <Card>
                <CardContent className="p-4 space-y-2">
                  <h2 className="font-bold text-base">Expenses</h2>
                  {expenses.map(e => (
                    <div key={e.id} className="flex justify-between items-center py-2 border-b border-border last:border-0 text-sm">
                      <div>
                        <p className="font-medium">{e.description}</p>
                        <p className="text-xs text-muted-foreground">{e.category} · {e.payment_method}</p>
                      </div>
                      <p className="font-bold text-destructive">{fmt(e.amount)}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Totals footer */}
            <Card className="bg-primary text-primary-foreground">
              <CardContent className="p-4 space-y-2">
                <div className="flex justify-between text-sm opacity-90">
                  <span>Total Income</span><span className="font-semibold">{fmt(totalIncome)}</span>
                </div>
                <div className="flex justify-between text-sm opacity-90">
                  <span>Total Expenses</span><span className="font-semibold">-{fmt(totalExpenses)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-primary-foreground/20 pt-2 mt-1">
                  <span>Net Profit</span><span>{fmt(netProfit)}</span>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};

export default CashSummary;
