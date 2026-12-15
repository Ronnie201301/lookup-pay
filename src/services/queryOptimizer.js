import db from './db';
import { cacheService } from './cacheService';

/**
 * Optimized queries with caching for common operations
 */
export class QueryOptimizer {
  // Get receipts with pagination and caching
  async getReceiptsPaginated(enterpriseId, offset = 0, limit = 20, filters = {}) {
    const cacheKey = `receipts_${enterpriseId}_${offset}_${limit}_${JSON.stringify(filters)}`;
    
    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    let query = db.receipts
      .where('enterprise_id')
      .equals(enterpriseId);

    if (filters.status) {
      query = query.filter(r => r.status === filters.status);
    }

    const results = await query
      .reverse()
      .sortBy('created_at')
      .then(items => items.slice(offset, offset + limit));

    cacheService.set(cacheKey, results, 2 * 60 * 1000); // 2 min cache
    return results;
  }

  // Get today's sales with caching
  async getTodaysSales(enterpriseId) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cacheKey = `today_sales_${enterpriseId}_${today.getTime()}`;

    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    const receipts = await db.receipts
      .where('enterprise_id')
      .equals(enterpriseId)
      .filter(r => {
        if (r.status !== 'completed') return false;
        const createdAt = new Date(r.created_at);
        return createdAt >= today;
      })
      .toArray();

    const total = receipts.reduce((sum, r) => sum + r.total_amount, 0);
    const result = { total, count: receipts.length };

    cacheService.set(cacheKey, result, 60 * 1000); // 1 min cache
    return result;
  }

  // Get low stock products with caching
  async getLowStockProducts(enterpriseId) {
    const cacheKey = `low_stock_${enterpriseId}`;

    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    const products = await db.products
      .where('enterprise_id')
      .equals(enterpriseId)
      .filter(p => p.is_active && p.stock_quantity > 0 && p.stock_quantity <= p.low_stock_threshold)
      .toArray();

    cacheService.set(cacheKey, products, 2 * 60 * 1000); // 2 min cache
    return products;
  }

  // Get customers with pagination
  async getCustomersPaginated(enterpriseId, offset = 0, limit = 20, searchTerm = '') {
    const cacheKey = `customers_${enterpriseId}_${offset}_${limit}_${searchTerm}`;

    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    let query = db.customers
      .where('enterprise_id')
      .equals(enterpriseId);

    let results = await query.toArray();

    // Apply search filter in memory (Dexie doesn't support complex text search)
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      results = results.filter(c => 
        (c.name && c.name.toLowerCase().includes(term)) ||
        (c.phone_number && c.phone_number.includes(term))
      );
    }

    // Sort by last_seen_at
    results.sort((a, b) => new Date(b.last_seen_at) - new Date(a.last_seen_at));

    // Apply pagination
    const paginated = results.slice(offset, offset + limit);

    cacheService.set(cacheKey, paginated, 2 * 60 * 1000);
    return paginated;
  }

  // Get stats for date range with caching
  async getStatsForDateRange(enterpriseId, startDate, endDate) {
    const cacheKey = `stats_${enterpriseId}_${startDate.getTime()}_${endDate.getTime()}`;

    const cached = cacheService.get(cacheKey);
    if (cached) return cached;

    const receipts = await db.receipts
      .where('enterprise_id')
      .equals(enterpriseId)
      .filter(r => {
        if (r.status !== 'completed') return false;
        const createdAt = new Date(r.created_at);
        return createdAt >= startDate && createdAt <= endDate;
      })
      .toArray();

    const stats = {
      totalSales: receipts.reduce((sum, r) => sum + r.total_amount, 0),
      totalTransactions: receipts.length,
      avgOrderValue: receipts.length > 0 ? receipts.reduce((sum, r) => sum + r.total_amount, 0) / receipts.length : 0,
      receipts
    };

    // Cache for 5 minutes
    cacheService.set(cacheKey, stats, 5 * 60 * 1000);
    return stats;
  }

  // Invalidate all caches (call after data mutations)
  invalidateAll() {
    cacheService.clear();
  }

  // Invalidate specific entity caches
  invalidate(entity, enterpriseId) {
    const patterns = {
      receipts: [`receipts_${enterpriseId}`, `today_sales_${enterpriseId}`, `stats_${enterpriseId}`],
      products: [`low_stock_${enterpriseId}`],
      customers: [`customers_${enterpriseId}`]
    };

    const keysToDelete = patterns[entity] || [];
    
    // Delete matching cache keys
    for (const [key] of cacheService.cache.entries()) {
      for (const pattern of keysToDelete) {
        if (key.startsWith(pattern)) {
          cacheService.delete(key);
        }
      }
    }
  }
}

export const queryOptimizer = new QueryOptimizer();
