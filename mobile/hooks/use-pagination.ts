import { DocumentData, Query, QueryDocumentSnapshot, getDocs } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';

interface UsePaginationOptions {
  pageSize?: number;
}

interface UsePaginationResult<T> {
  data: T[];
  loading: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  resetPagination: () => void;
}

/**
 * Hook for implementing pagination with Firestore queries
 * Supports infinite scroll pattern
 */
export const usePagination = <T extends DocumentData>(
  getQuery: (lastDoc?: QueryDocumentSnapshot | null) => Query,
  mapDocument: (doc: QueryDocumentSnapshot) => T,
  options: UsePaginationOptions = {}
): UsePaginationResult<T> => {
  const { pageSize = 20 } = options;

  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);

  /**
   * Load the next page of data
   */
  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      const q = getQuery(lastDoc);
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setHasMore(false);
        setLoading(false);
        return;
      }

      const newData = snapshot.docs.map(mapDocument);
      
      setData(prev => [...prev, ...newData]);
      setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
      setHasMore(snapshot.docs.length === pageSize);
    } catch (error) {
      console.error('Error loading more data:', error);
      setHasMore(false);
      // Re-throw for component to handle if needed
      throw error;
    } finally {
      setLoading(false);
    }
  }, [getQuery, loading, hasMore, lastDoc, pageSize, mapDocument]);

  /**
   * Refresh the list from the beginning
   */
  const refresh = useCallback(async () => {
    setData([]);
    setLastDoc(null);
    setHasMore(true);
    
    setLoading(true);
    try {
      const q = getQuery(null);
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setHasMore(false);
        setLoading(false);
        return;
      }

      const newData = snapshot.docs.map(mapDocument);
      
      setData(newData);
      setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
      setHasMore(snapshot.docs.length === pageSize);
    } catch (error) {
      console.error('Error refreshing data:', error);
      setHasMore(false);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [getQuery, pageSize, mapDocument]);

  /**
   * Reset pagination state and trigger reload
   */
  const resetPagination = useCallback(() => {
    setData([]);
    setLastDoc(null);
    setHasMore(true);
    setLoading(false);
  }, []);

  /**
   * Initial load on mount
   */
  useEffect(() => {
    if (data.length === 0 && !loading) {
      loadMore();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    data,
    loading,
    hasMore,
    loadMore,
    refresh,
    resetPagination,
  };
};
