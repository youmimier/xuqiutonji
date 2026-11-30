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
import { consumeLocalWrite } from './localWrites';
import type { Category, RecordRow } from './types';

export interface Notice {
  key: string;
  recordId: string;
  mine: boolean;
  title: string;
  account: string;
  categoryName: string;
  description: string;
  at: number;
}

export interface NoticeInput {
  title: string;
  account: string;
  categoryName: string;
  description: string;
  recordId?: string;
}

interface DataState {
  categories: Category[];
  records: RecordRow[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  lastSync: number | null;
  notices: Notice[];
  unread: number;
  dismissNotice: (key: string) => void;
  clearUnread: () => void;
  pushNotice: (input: NoticeInput) => void;
}

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);

  const inFlight = useRef(false);
  const pending = useRef(false);
  const timer = useRef<number | null>(null);
  const categoriesRef = useRef<Category[]>([]);

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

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

  /** 本页面自己的操作结果，保存成功后立即提示，不依赖实时推送 */
  const pushNotice = useCallback((input: NoticeInput) => {
    const notice: Notice = {
      key: `${input.recordId ?? 'local'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordId: input.recordId ?? '',
      mine: true,
      title: input.title,
      account: input.account,
      categoryName: input.categoryName,
      description: input.description,
      at: Date.now(),
    };
    setNotices((prev) => [notice, ...prev].slice(0, 4));
  }, []);

  const handleInsert = useCallback(
    (row: RecordRow) => {
      const mine = consumeLocalWrite(row.id);
      // 自己刚保存的已经在保存时提示过了，这里只处理别人新增的
      if (!mine) {
        const category = categoriesRef.current.find((c) => c.id === row.category_id);
        const notice: Notice = {
          key: `${row.id}-${Date.now()}`,
          recordId: row.id,
          mine: false,
          title: '有新需求',
          account: row.customer_account?.trim() || '无账号客户',
          categoryName: category
            ? category.is_deleted
              ? `${category.name}（已停用）`
              : category.name
            : '未知分类',
          description: row.description || '',
          at: Date.now(),
        };
        setNotices((prev) => [notice, ...prev].slice(0, 4));
        setUnread((n) => n + 1);
      }
      scheduleRefresh();
    },
    [scheduleRefresh],
  );

  const dismissNotice = useCallback((key: string) => {
    setNotices((prev) => prev.filter((n) => n.key !== key));
  }, []);

  const clearUnread = useCallback(() => setUnread(0), []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    void load();

    const channel = supabase
      .channel('xuqiu-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'records' }, (p) =>
        handleInsert(p.new as RecordRow),
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'records' }, scheduleRefresh)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'records' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, scheduleRefresh)
      .subscribe();

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [load, scheduleRefresh, handleInsert]);

  const value = useMemo<DataState>(
    () => ({
      categories,
      records,
      loading,
      error,
      refresh: load,
      lastSync,
      notices,
      unread,
      dismissNotice,
      clearUnread,
      pushNotice,
    }),
    [
      categories,
      records,
      loading,
      error,
      load,
      lastSync,
      notices,
      unread,
      dismissNotice,
      clearUnread,
      pushNotice,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
