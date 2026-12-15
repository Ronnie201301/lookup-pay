import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import db from '@/services/db';
import { formatCurrency } from '@/utils/currencyUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, AlertTriangle, Package } from 'lucide-react';

const LowStock = () => {
  const navigate = useNavigate();
  const { enterprise } = useAuth();
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLowStockProducts();
  }, [enterprise]);

  const loadLowStockProducts = async () => {
    try {
      if (!enterprise) return;
      
      const allProducts = await db.products
        .where('enterprise_id')
        .equals(enterprise.id)
        .toArray();
      
      // Filter products where stock is 5 or below only
      const lowStock = allProducts.filter(product => 
        product.is_active && 
        product.stock_quantity <= 5
      );
      
      // Sort by lowest stock first
      lowStock.sort((a, b) => a.stock_quantity - b.stock_quantity);
      
      setLowStockProducts(lowStock);
    } catch (error) {
      console.error('Error loading low stock products:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStockColor = (quantity) => {
    if (quantity === 0) return 'text-gray-500';
    if (quantity <= 2) return 'text-red-500';
    if (quantity <= 5) return 'text-orange-500';
    return 'text-green-500';
  };

  const getStockBadgeColor = (quantity) => {
    if (quantity === 0) return 'bg-gray-100 text-gray-700';
    if (quantity <= 2) return 'bg-red-100 text-red-700';
    if (quantity <= 5) return 'bg-orange-100 text-orange-700';
    return 'bg-green-100 text-green-700';
  };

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
            <div>
              <h1 className="text-2xl font-bold text-foreground">Low Stock Alert</h1>
              <p className="text-sm text-muted-foreground">Products with stock below threshold</p>
            </div>
          </div>
        </div>

        {/* Alert Summary */}
        {lowStockProducts.length > 0 && (
          <Card className="mb-6 border-orange-200 bg-orange-50">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-8 w-8 text-orange-500" />
                <div>
                  <p className="font-semibold text-orange-900">
                    {lowStockProducts.length} {lowStockProducts.length === 1 ? 'product needs' : 'products need'} restocking
                  </p>
                  <p className="text-sm text-orange-700">
                    These products are running low. Consider restocking soon to avoid running out.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Low Stock Products */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground mt-4">Loading products...</p>
          </div>
        ) : lowStockProducts.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg font-semibold text-foreground mb-2">All stock levels are healthy!</p>
              <p className="text-muted-foreground">No products are currently running low on stock.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {lowStockProducts.map((product) => (
              <Card key={product.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-foreground">{product.name}</h3>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStockBadgeColor(product.stock_quantity)}`}>
                          {product.stock_quantity} in stock
                        </span>
                      </div>
                      
                      {product.description && (
                        <p className="text-sm text-muted-foreground mb-3">{product.description}</p>
                      )}

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <p className="text-xs text-muted-foreground">Current Stock</p>
                          <p className={`text-lg font-bold ${getStockColor(product.stock_quantity)}`}>
                            {product.stock_quantity}
                          </p>
                        </div>
                        
                        <div>
                          <p className="text-xs text-muted-foreground">Threshold</p>
                          <p className="text-lg font-semibold text-foreground">
                            {product.low_stock_threshold || 5}
                          </p>
                        </div>
                        
                        <div>
                          <p className="text-xs text-muted-foreground">Price</p>
                          <p className="text-lg font-semibold text-primary">
                            {formatCurrency(product.price)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground">SKU</p>
                          <p className="text-lg font-semibold text-foreground">
                            {product.sku || 'N/A'}
                          </p>
                        </div>
                      </div>

                      {/* Urgency Indicator */}
                      <div className="mt-4">
                        {product.stock_quantity === 0 ? (
                          <div className="flex items-center gap-2 text-gray-600">
                            <div className="w-2 h-2 rounded-full bg-gray-500"></div>
                            <span className="text-sm font-medium">Out of Stock</span>
                          </div>
                        ) : product.stock_quantity <= 2 ? (
                          <div className="flex items-center gap-2 text-red-600">
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                            <span className="text-sm font-medium">Critical - Restock Immediately</span>
                          </div>
                        ) : product.stock_quantity <= 5 ? (
                          <div className="flex items-center gap-2 text-orange-600">
                            <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                            <span className="text-sm font-medium">Low - Restock Soon</span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <Button
                      onClick={() => navigate('/products')}
                      variant="outline"
                      size="sm"
                      className="ml-4"
                    >
                      Manage
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Quick Action */}
        {lowStockProducts.length > 0 && (
          <div className="mt-6">
            <Button
              onClick={() => navigate('/products')}
              className="w-full bg-secondary hover:bg-secondary/90"
            >
              Go to Products to Restock
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LowStock;
