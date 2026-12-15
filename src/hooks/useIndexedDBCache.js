import { useState, useEffect, useRef } from 'react';

/**
 * Hook for caching IndexedDB query results with automatic invalidation
 */
export const useIndexedDBCache = (queryFn, dependencies = [], cacheTime = 5 * 60 * 1000) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const cacheRef = useRef(new Map());
  const timestampRef = useRef(new Map());

  const getCacheKey = (deps) => JSON.stringify(deps);

  useEffect(() => {
    let isMounted = true;
    const cacheKey = getCacheKey(dependencies);

    const fetchData = async () => {
      try {
        // Check cache validity
        const cachedData = cacheRef.current.get(cacheKey);
        const cachedTime = timestampRef.current.get(cacheKey);
        const now = Date.now();

        if (cachedData && cachedTime && (now - cachedTime) < cacheTime) {
          if (isMounted) {
            setData(cachedData);
            setLoading(false);
          }
          return;
        }

        // Fetch fresh data
        setLoading(true);
        const result = await queryFn();
        
        if (isMounted) {
          // Update cache
          cacheRef.current.set(cacheKey, result);
          timestampRef.current.set(cacheKey, now);
          
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(err);
          console.error('IndexedDB cache error:', err);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [JSON.stringify(dependencies), cacheTime]);

  const invalidateCache = () => {
    const cacheKey = getCacheKey(dependencies);
    cacheRef.current.delete(cacheKey);
    timestampRef.current.delete(cacheKey);
  };

  const refetch = async () => {
    invalidateCache();
    setLoading(true);
    try {
      const result = await queryFn();
      const cacheKey = getCacheKey(dependencies);
      cacheRef.current.set(cacheKey, result);
      timestampRef.current.set(cacheKey, Date.now());
      setData(result);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return { data, loading, error, refetch, invalidateCache };
};

/**
 * Hook for paginated data with IndexedDB
 */
export const usePaginatedQuery = (queryFn, pageSize = 20) => {
  const [data, setData] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);

  const loadMore = async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      const offset = page * pageSize;
      const results = await queryFn(offset, pageSize);
      
      if (results.length < pageSize) {
        setHasMore(false);
      }
      
      setData(prev => [...prev, ...results]);
      setPage(prev => prev + 1);
    } catch (error) {
      console.error('Pagination error:', error);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setData([]);
    setPage(0);
    setHasMore(true);
  };

  return { data, loading, hasMore, loadMore, reset };
};
