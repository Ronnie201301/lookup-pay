import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRole } from '@/hooks/useUserRole';
import { useCurrency } from '@/hooks/useCurrency';
import db from '@/services/db';
import { queryOptimizer } from '@/services/queryOptimizer';
import { syncService } from '@/services/syncService';
import { backgroundSyncService } from '@/services/backgroundSyncService';
import { Cloud, AlertCircle, Settings } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import logo from '@/assets/logo.png';

const Dashboard = () => {
  const navigate = useNavigate();
  const { enterprise, signOut } = useAuth();
  const { isAdmin, loading: roleLoading } = useUserRole();
  const { fmt } = useCurrency();
  const { toast } = useToast();
  const [stats, setStats] = useState({
    todaySales: 0,
    todayReceipts: 0,
    lowStockCount: 0,
    pendingInvoices: 0
  });
  const [syncStatus, setSyncStatus] = useState({
    pending_changes: 0,
    last_sync_at: null,
    is_synced: true
  });
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardStats();
    loadSyncStatus();
  }, [enterprise]);

  const loadSyncStatus = async () => {
    if (!enterprise) return;
    try {
      const status = await syncService.getSyncStatus(enterprise.id);
      setSyncStatus(status);
    } catch (error) {
      console.error('Error loading sync status:', error);
    }
  };

  const loadDashboardStats = async () => {
    try {
      if (!enterprise) return;

      setLoading(true);

      // Use optimized cached query for today's sales
      const todaySalesData = await queryOptimizer.getTodaysSales(enterprise.id);

      // Get low stock products with caching
      const lowStockProducts = await queryOptimizer.getLowStockProducts(enterprise.id);

      // Pending invoices
      const invoices = await db.invoices
        .where('enterprise_id')
        .equals(enterprise.id)
        .filter(i => i.status === 'sent')
        .toArray();

      setStats({
        todaySales: todaySalesData.total,
        todayReceipts: todaySalesData.count,
        lowStockCount: lowStockProducts.length,
        pendingInvoices: invoices.length
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    if (!enterprise || syncing) return;
    
    setSyncing(true);
    try {
      const result = await backgroundSyncService.triggerSync();

      if (result && result.success) {
        toast({
          title: 'Sync Complete',
          description: result.message,
        });
      } else if (result && result.errors && result.errors.length > 0) {
        const first = result.errors[0];
        toast({
          title: 'Sync Incomplete',
          description: `${result.errors.length} item(s) failed — ${first.table} ${first.operation}: ${first.error}`,
          variant: 'destructive',
        });
      }

      // Reload sync status and stats regardless of result
      setTimeout(async () => {
        await loadSyncStatus();
        await loadDashboardStats();
      }, 100);
    } catch (error) {
      console.error('Sync error:', error);
      toast({
        title: 'Sync Failed',
        description: error.message || 'Could not sync data. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-primary text-primary-foreground py-6 px-4 shadow-lg">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <img src={logo} alt="LookUp Pay" className="h-12 w-12 object-contain rounded-lg" />
              <div>
                <h1 className="text-2xl font-bold">{enterprise?.business_name || 'LookUp Pay'}</h1>
                <p className="text-sm opacity-90">{enterprise?.tagline || 'Your business, simplified'}</p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="text-sm bg-primary-foreground/10 hover:bg-primary-foreground/20 px-4 py-2 rounded-lg font-medium transition-colors"
            >
              Sign Out
            </button>
          </div>

          {/* Sync Status Bar */}
          <div className="flex items-center justify-between gap-4 bg-primary-foreground/10 rounded-lg p-3">
            <div className="flex items-center gap-3">
              <Cloud className={`w-5 h-5 ${syncStatus.is_synced ? 'text-green-300' : 'text-yellow-300'}`} />
              <div className="text-sm">
                <p className="font-medium">
                  {syncStatus.is_synced ? 'All data synced' : `${syncStatus.pending_changes} changes pending`}
                </p>
                <p className="text-xs opacity-75">
                  Last sync: {syncService.formatLastSync(syncStatus.last_sync_at)}
                </p>
              </div>
            </div>
            
            <button
              onClick={handleSync}
              disabled={syncing}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
                syncing 
                  ? 'bg-primary-foreground/20 cursor-not-allowed' 
                  : 'bg-primary-foreground/20 hover:bg-primary-foreground/30'
              }`}
            >
              <Cloud className={`w-4 h-4 ${syncing ? 'animate-pulse' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
              {!syncStatus.is_synced && (
                <span className="bg-yellow-400 text-yellow-900 text-xs font-bold px-2 py-0.5 rounded-full">
                  {syncStatus.pending_changes}
                </span>
              )}
            </button>
          </div>

          {/* Warning Banner for Pending Sync */}
          {!syncStatus.is_synced && syncStatus.pending_changes > 5 && (
            <div className="mt-3 bg-yellow-400/20 border border-yellow-300/30 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-300 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-yellow-100">
                  You have {syncStatus.pending_changes} unsaved changes
                </p>
                <p className="text-xs text-yellow-200/80 mt-1">
                  Sync your data to back it up to the cloud and access it from other devices.
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
              <p className="mt-4 text-muted-foreground">Loading dashboard...</p>
            </div>
          ) : (
            <>
              {/* Primary Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <button
                  onClick={() => navigate('/receipts/new')}
                  className="bg-secondary hover:bg-secondary/90 text-secondary-foreground py-8 rounded-lg font-bold text-xl shadow-lg transition-all hover:scale-105 flex items-center justify-center gap-3"
                >
                  <span className="text-3xl">🧾</span>
                  Create Receipt
                </button>
                <button
                  onClick={() => navigate('/invoices/new')}
                  className="bg-secondary hover:bg-secondary/90 text-secondary-foreground py-8 rounded-lg font-bold text-xl shadow-lg transition-all hover:scale-105 flex items-center justify-center gap-3"
                >
                  <span className="text-3xl">📄</span>
                  Create Invoice
                </button>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {/* Today's Sales */}
                <div className="bg-card rounded-lg p-6 shadow-sm border border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground mb-1">Today's Sales</p>
                      <p className="text-3xl font-bold text-primary">{fmt(stats.todaySales)}</p>
                      <p className="text-xs text-muted-foreground mt-1">{stats.todayReceipts} transactions</p>
                    </div>
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                      <span className="text-2xl">💰</span>
                    </div>
                  </div>
                </div>

                {/* Pending Invoices */}
                <div className="bg-card rounded-lg p-6 shadow-sm border border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground mb-1">Pending Invoices</p>
                      <p className="text-3xl font-bold text-secondary">{stats.pendingInvoices}</p>
                      <p className="text-xs text-muted-foreground mt-1">awaiting payment</p>
                    </div>
                    <div className="w-12 h-12 bg-secondary/10 rounded-full flex items-center justify-center">
                      <span className="text-2xl">📄</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <button
                  onClick={() => navigate('/products')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">📦</span>
                  <span className="text-sm">Products</span>
                </button>
                <button
                  onClick={() => navigate('/customers')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">👥</span>
                  <span className="text-sm">Customers</span>
                </button>
                <button
                  onClick={() => navigate('/receipts')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">🧾</span>
                  <span className="text-sm">Receipts</span>
                </button>
                <button
                  onClick={() => navigate('/invoices')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">📄</span>
                  <span className="text-sm">Invoices</span>
                </button>
                <button
                  onClick={() => navigate('/products')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2 relative"
                >
                  <span className="text-3xl">⚠️</span>
                  <span className="text-sm">Low Stock</span>
                  {stats.lowStockCount > 0 && (
                    <span className="absolute top-2 right-2 text-xs bg-destructive text-destructive-foreground px-2 py-0.5 rounded-full">
                      {stats.lowStockCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => navigate('/stats')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">📊</span>
                  <span className="text-sm">View Stats</span>
                </button>

                <button
                  onClick={() => navigate('/cash-summary')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">💰</span>
                  <span className="text-sm">Cash Summary</span>
                </button>

                <button
                  onClick={() => navigate('/expenses')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">📉</span>
                  <span className="text-sm">Expenses</span>
                </button>

                <button
                  onClick={() => navigate('/staff')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">👥</span>
                  <span className="text-sm">Staff</span>
                </button>

                <button
                  onClick={() => navigate('/settings')}
                  className="bg-card hover:bg-accent border border-border text-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                >
                  <span className="text-3xl">⚙️</span>
                  <span className="text-sm">Settings</span>
                </button>
                
                {/* Admin Link - Only visible to admins */}
                {isAdmin && (
                  <button
                    onClick={() => navigate('/admin/users')}
                    className="bg-destructive hover:bg-destructive/90 border border-destructive text-destructive-foreground py-6 rounded-lg font-medium transition-all hover:shadow-md flex flex-col items-center gap-2"
                  >
                    <span className="text-3xl">🔐</span>
                    <span className="text-sm">Admin Panel</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-primary py-4 px-4 text-center">
        <p className="text-sm text-primary-foreground">
          © {new Date().getFullYear()} LookUp Pay. All rights reserved.
        </p>
      </footer>
    </div>
  );
};

export default Dashboard;
