import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import db from '@/services/db';
import { formatCurrency } from '@/utils/currencyUtils';
import { formatPhoneDisplay } from '@/utils/phoneUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Search, Users, ShoppingBag, DollarSign, Phone, User } from 'lucide-react';

const CustomerList = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerReceipts, setCustomerReceipts] = useState([]);

  useEffect(() => {
    loadCustomers();
  }, [enterprise]);

  useEffect(() => {
    filterAndSortCustomers();
  }, [customers, searchTerm, sortBy]);

  const loadCustomers = async () => {
    try {
      if (!enterprise) return;
      
      const allCustomers = await db.customers
        .where('enterprise_id')
        .equals(enterprise.id)
        .toArray();
      
      setCustomers(allCustomers);
    } catch (error) {
      console.error('Error loading customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortCustomers = () => {
    let filtered = [...customers];

    if (searchTerm) {
      filtered = filtered.filter(c =>
        c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.phone_number?.includes(searchTerm)
      );
    }

    if (sortBy === 'recent') {
      filtered.sort((a, b) => new Date(b.last_seen_at) - new Date(a.last_seen_at));
    } else if (sortBy === 'name') {
      filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sortBy === 'purchases') {
      filtered.sort((a, b) => b.total_purchases_count - a.total_purchases_count);
    } else if (sortBy === 'spent') {
      filtered.sort((a, b) => b.total_purchases_amount - a.total_purchases_amount);
    }

    setFilteredCustomers(filtered);
  };

  const loadCustomerReceipts = async (customerId) => {
    try {
      const receipts = await db.receipts
        .where('customer_id')
        .equals(customerId)
        .reverse()
        .sortBy('created_at');
      
      setCustomerReceipts(receipts);
    } catch (error) {
      console.error('Error loading customer receipts:', error);
    }
  };

  const handleViewCustomer = async (customer) => {
    setSelectedCustomer(customer);
    await loadCustomerReceipts(customer.id);
  };

  const getTimeSince = (date) => {
    const now = new Date();
    const then = new Date(date);
    const diffMs = now - then;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  };

  const totalCustomers = customers.length;
  const totalRevenue = customers.reduce((sum, c) => sum + c.total_purchases_amount, 0);
  const totalPurchases = customers.reduce((sum, c) => sum + c.total_purchases_count, 0);

  // Customer Details View
  if (selectedCustomer) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <button
              onClick={() => setSelectedCustomer(null)}
              className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors"
            >
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <h1 className="text-2xl font-bold text-foreground">Customer Details</h1>
          </div>

          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="text-primary">{selectedCustomer.name || 'Walk-in Customer'}</CardTitle>
              <p className="text-sm text-muted-foreground">{formatPhoneDisplay(selectedCustomer.phone_number)}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total Purchases</p>
                  <p className="text-2xl font-bold text-foreground">{selectedCustomer.total_purchases_count}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Spent</p>
                  <p className="text-2xl font-bold text-primary">{formatCurrency(selectedCustomer.total_purchases_amount)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">First Seen</p>
                  <p className="text-foreground">{new Date(selectedCustomer.first_seen_at).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Last Seen</p>
                  <p className="text-foreground">{getTimeSince(selectedCustomer.last_seen_at)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="mb-4">
            <h2 className="text-lg font-semibold text-foreground mb-3">Purchase History</h2>
            {customerReceipts.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">No receipts found</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {customerReceipts.map((receipt) => (
                  <Card key={receipt.id}>
                    <CardContent className="pt-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-foreground">{receipt.receipt_number}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(receipt.created_at).toLocaleDateString()} at{' '}
                            {new Date(receipt.created_at).toLocaleTimeString()}
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {receipt.items.length} {receipt.items.length === 1 ? 'item' : 'items'}
                          </p>
                        </div>
                        <p className="text-lg font-bold text-primary">{formatCurrency(receipt.total_amount)}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Main Customer List View
  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center justify-center h-10 w-10 rounded-md bg-white text-foreground hover:bg-white/90 border border-border font-bold transition-colors"
            >
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <h1 className="text-2xl font-bold text-foreground">Customers</h1>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Customers</p>
                  <p className="text-2xl font-bold text-foreground">{totalCustomers}</p>
                </div>
                <Users className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Purchases</p>
                  <p className="text-2xl font-bold text-foreground">{totalPurchases}</p>
                </div>
                <ShoppingBag className="h-8 w-8 text-secondary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-2xl font-bold text-foreground">{formatCurrency(totalRevenue)}</p>
                </div>
                <DollarSign className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Sort */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-background text-foreground"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2 border border-border rounded-lg bg-background text-foreground"
          >
            <option value="recent">Recent</option>
            <option value="name">Name (A-Z)</option>
            <option value="purchases">Most Purchases</option>
            <option value="spent">Highest Spent</option>
          </select>
        </div>

        {/* Customer Cards */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground mt-4">Loading customers...</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No customers found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCustomers.map((customer) => (
              <Card
                key={customer.id}
                className="cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => handleViewCustomer(customer)}
              >
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-lg text-foreground truncate">
                        {customer.name || 'Walk-in Customer'}
                      </CardTitle>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                        <Phone className="h-3 w-3" />
                        <span className="truncate">{formatPhoneDisplay(customer.phone_number)}</span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Purchases</span>
                      <span className="font-semibold text-foreground">{customer.total_purchases_count}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Total Spent</span>
                      <span className="font-semibold text-primary">{formatCurrency(customer.total_purchases_amount)}</span>
                    </div>
                    <div className="pt-2 border-t border-border">
                      <p className="text-xs text-muted-foreground">Last seen {getTimeSince(customer.last_seen_at)}</p>
                    </div>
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

export default CustomerList;
