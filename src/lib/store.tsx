import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase, isSupabaseConfigured } from './supabase';
import type { Category, RecordRow } from './types';

interface DataState {
  categories: Category[];
  records: RecordRow[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  lastSync: number | null;
}

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const inFlight = useRef(false);
  const pending = useRef(false);
  const timer = useRef<number | null>(null);

  const load = useCallback(async () => {
    // 同一时刻只允许一个请求在飞；期间到来的变更合并到下一轮
    if (inFlight.current) {
      pending.current = true;
      return;
    }
    inFlight.current = true;
    try {
      const [catRes, recRes] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order').order('created_at'),
        supabase.from('records').select('*').order('record_date', { ascending: false }),
      ]);
      if (catRes.error) throw catRes.error;
      if (recRes.error) throw recRes.error;
      setCategories((catRes.data ?? []) as Category[]);
      setRecords((recRes.data ?? []) as RecordRow[]);
      setError(null);
      setLastSync(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      inFlight.current = false;
      if (pending.current) {
        pending.current = false;
        void load();
      }
    }
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void load();
    }, 250);
  }, [load]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    void load();

    const channel = supabase
      .channel('xuqiu-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, scheduleRefresh)
      .subscribe();

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [load, scheduleRefresh]);

  const value = useMemo<DataState>(
    () => ({ categories, records, loading, error, refresh: load, lastSync }),
    [categories, records, loading, error, load, lastSync],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
