import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/utils/currencyUtils';
import { queryOptimizer } from '@/services/queryOptimizer';
import db from '@/services/db';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { ChevronLeft } from 'lucide-react';
import logo from '@/assets/logo.png';

const Stats = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const [dateRange, setDateRange] = useState('today'); // today, week, month, custom
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [stats, setStats] = useState({
    totalSales: 0,
    totalTransactions: 0,
    avgOrderValue: 0,
    paymentBreakdown: [],
    topProducts: [],
    customerInsights: {
      totalCustomers: 0,
      newCustomers: 0,
      repeatCustomers: 0
    },
    dailySales: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, [enterprise, dateRange, customStartDate, customEndDate]);

  const getDateRange = () => {
    const now = new Date();
    let startDate = new Date();
    let endDate = new Date();

    if (dateRange === 'today') {
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
    } else if (dateRange === 'week') {
      startDate.setDate(now.getDate() - 7);
      startDate.setHours(0, 0, 0, 0);
    } else if (dateRange === 'month') {
      startDate.setDate(now.getDate() - 30);
      startDate.setHours(0, 0, 0, 0);
    } else if (dateRange === 'custom' && customStartDate && customEndDate) {
      startDate = new Date(customStartDate);
      endDate = new Date(customEndDate);
      endDate.setHours(23, 59, 59, 999);
    }

    return { startDate, endDate };
  };

  const loadStats = async () => {
    try {
      if (!enterprise) return;

      setLoading(true);
      const { startDate, endDate } = getDateRange();

      // Use optimized cached query
      const { receipts, totalSales, totalTransactions, avgOrderValue } = 
        await queryOptimizer.getStatsForDateRange(enterprise.id, startDate, endDate);

      // Payment method breakdown (memoized calculation)
      const paymentMethodMap = {};
      receipts.forEach(r => {
        const type = r.payment_method_type || 'unknown';
        const label = r.payment_method_label || type || 'Unknown Payment';
        
        // Use type as primary key to avoid duplicates
        if (!paymentMethodMap[type]) {
          paymentMethodMap[type] = {
            name: label,
            type: type,
            total: 0,
            count: 0
          };
        } else {
          // If this label is more specific (has account info), use it
          if (label.length > paymentMethodMap[type].name.length) {
            paymentMethodMap[type].name = label;
          }
        }
        paymentMethodMap[type].total += r.total_amount;
        paymentMethodMap[type].count++;
      });

      const paymentBreakdown = Object.values(paymentMethodMap).map(pm => ({
        name: pm.name,
        value: pm.total,
        count: pm.count,
        percentage: totalSales > 0 ? ((pm.total / totalSales) * 100).toFixed(1) : 0
      }));

      // Top products
      const productMap = {};
      receipts.forEach(r => {
        r.items.forEach(item => {
          if (!productMap[item.product_id]) {
            productMap[item.product_id] = {
              name: item.name,
              qty: 0,
              revenue: 0
            };
          }
          productMap[item.product_id].qty += item.qty;
          productMap[item.product_id].revenue += item.subtotal;
        });
      });

      const topProducts = Object.values(productMap)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

      // Customer insights
      const uniqueCustomerIds = new Set(
        receipts.filter(r => r.customer_id).map(r => r.customer_id)
      );
      const totalCustomers = uniqueCustomerIds.size;

      const customerPurchaseCounts = {};
      receipts.forEach(r => {
        if (r.customer_id) {
          customerPurchaseCounts[r.customer_id] = (customerPurchaseCounts[r.customer_id] || 0) + 1;
        }
      });

      const repeatCustomers = Object.values(customerPurchaseCounts).filter(count => count > 1).length;

      // Get new customers in this period
      const allCustomers = await db.customers
        .where('enterprise_id')
        .equals(enterprise.id)
        .filter(c => {
          const firstSeen = new Date(c.first_seen_at);
          return firstSeen >= startDate && firstSeen <= endDate;
        })
        .toArray();

      const newCustomers = allCustomers.length;

      setStats({
        totalSales,
        totalTransactions,
        avgOrderValue,
        paymentBreakdown,
        topProducts,
        customerInsights: {
          totalCustomers,
          newCustomers,
          repeatCustomers
        }
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['#06B6D4', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 rounded-lg shadow-lg border-2 border-gray-200">
          <p className="font-semibold text-gray-900">{payload[0].name}</p>
          <p className="text-cyan-600 font-bold">{formatCurrency(payload[0].value)}</p>
          <p className="text-sm text-gray-600">{payload[0].payload.count} transactions</p>
          <p className="text-sm text-gray-600">{payload[0].payload.percentage}%</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-cyan-500 text-white py-4 px-4 shadow-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-white hover:bg-white/10 p-2 rounded-lg font-bold transition-colors"
            >
              <ChevronLeft className="h-6 w-6 stroke-[3]" />
            </button>
            <img src={logo} alt="LookUp Pay" className="h-10 w-10 object-contain" />
            <div>
              <h1 className="text-xl font-bold">Sales Statistics</h1>
              <p className="text-xs text-cyan-50">Analytics & Reports</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6">
        <div className="max-w-6xl mx-auto">
          {/* Date Range Selector */}
          <div className="bg-white rounded-xl shadow p-4 mb-6">
            <div className="flex flex-wrap gap-3 items-center">
              <button
                onClick={() => setDateRange('today')}
                className={`px-4 py-2 rounded-lg font-semibold ${
                  dateRange === 'today'
                    ? 'bg-cyan-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Today
              </button>
              <button
                onClick={() => setDateRange('week')}
                className={`px-4 py-2 rounded-lg font-semibold ${
                  dateRange === 'week'
                    ? 'bg-cyan-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Last 7 Days
              </button>
              <button
                onClick={() => setDateRange('month')}
                className={`px-4 py-2 rounded-lg font-semibold ${
                  dateRange === 'month'
                    ? 'bg-cyan-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Last 30 Days
              </button>
              <button
                onClick={() => setDateRange('custom')}
                className={`px-4 py-2 rounded-lg font-semibold ${
                  dateRange === 'custom'
                    ? 'bg-cyan-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Custom Range
              </button>

              {dateRange === 'custom' && (
                <>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-3 py-2 border-2 border-gray-300 rounded-lg"
                  />
                  <span className="text-gray-600">to</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-3 py-2 border-2 border-gray-300 rounded-lg"
                  />
                </>
              )}
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading statistics...</p>
            </div>
          ) : (
            <>
              {/* Main Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <p className="text-sm text-gray-600 font-medium mb-2">Total Sales</p>
                  <p className="text-3xl font-bold text-green-600">
                    {formatCurrency(stats.totalSales)}
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    {stats.totalTransactions} transaction{stats.totalTransactions !== 1 ? 's' : ''}
                  </p>
                </div>

                <div className="bg-white rounded-xl shadow-lg p-6">
                  <p className="text-sm text-gray-600 font-medium mb-2">Total Transactions</p>
                  <p className="text-3xl font-bold text-blue-600">{stats.totalTransactions}</p>
                  <p className="text-sm text-gray-500 mt-2">Completed receipts</p>
                </div>

                <div className="bg-white rounded-xl shadow-lg p-6">
                  <p className="text-sm text-gray-600 font-medium mb-2">Avg Order Value</p>
                  <p className="text-3xl font-bold text-purple-600">
                    {formatCurrency(stats.avgOrderValue)}
                  </p>
                  <p className="text-sm text-gray-500 mt-2">Per transaction</p>
                </div>
              </div>

              {/* Payment Method Breakdown */}
              <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">
                  Payment Method Breakdown
                </h2>

                {stats.paymentBreakdown.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <p className="text-lg">No transactions in this period</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Pie Chart */}
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={stats.paymentBreakdown}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, percentage }) => `${name} (${percentage}%)`}
                            outerRadius={100}
                            fill="#8884d8"
                            dataKey="value"
                          >
                            {stats.paymentBreakdown.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Breakdown List */}
                    <div className="space-y-3">
                      {stats.paymentBreakdown.map((method, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: COLORS[index % COLORS.length] }}
                            />
                            <div>
                              <p className="font-semibold text-gray-900">{method.name}</p>
                              <p className="text-sm text-gray-600">{method.count} transactions</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-gray-900">
                              {formatCurrency(method.value)}
                            </p>
                            <p className="text-sm text-gray-600">{method.percentage}%</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Top Products */}
              <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Top Products</h2>

                {stats.topProducts.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No products sold in this period</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {stats.topProducts.map((product, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-cyan-500 text-white rounded-lg flex items-center justify-center font-bold">
                            {index + 1}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{product.name}</p>
                            <p className="text-sm text-gray-600">{product.qty} sold</p>
                          </div>
                        </div>
                        <p className="font-bold text-cyan-600">
                          {formatCurrency(product.revenue)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Customer Insights */}
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Customer Insights</h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-blue-50 rounded-lg p-4">
                    <p className="text-sm text-blue-600 font-medium">Unique Customers</p>
                    <p className="text-3xl font-bold text-blue-700">
                      {stats.customerInsights.totalCustomers}
                    </p>
                    <p className="text-sm text-blue-600 mt-1">Served in period</p>
                  </div>

                  <div className="bg-green-50 rounded-lg p-4">
                    <p className="text-sm text-green-600 font-medium">New Customers</p>
                    <p className="text-3xl font-bold text-green-700">
                      {stats.customerInsights.newCustomers}
                    </p>
                    <p className="text-sm text-green-600 mt-1">First purchase</p>
                  </div>

                  <div className="bg-purple-50 rounded-lg p-4">
                    <p className="text-sm text-purple-600 font-medium">Repeat Customers</p>
                    <p className="text-3xl font-bold text-purple-700">
                      {stats.customerInsights.repeatCustomers}
                    </p>
                    <p className="text-sm text-purple-600 mt-1">2+ purchases</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Stats;