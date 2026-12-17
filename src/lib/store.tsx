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
import { supabase, isSupabaseConfigured, todayISO } from './supabase';
import { consumeLocalWrite } from './localWrites';
import { COMMON_TYPES } from './commonTypes';
import {
  loadDisplayCurrency,
  loadExchangeRate,
  saveDisplayCurrency,
  saveExchangeRate,
  toNum,
} from './intelligence';
import {
  buildMarketBaseline,
  clearLocalSupply,
  loadLocalSupply,
  saveLocalSupply,
} from './marketBaseline';
import type {
  Category,
  CurrencyCode,
  Priority,
  ProductStatus,
  RecordRow,
  SupportLevel,
  SupportStatus,
  TechStatus,
  TypeVote,
  Vendor,
  VendorCapability,
  VendorInput,
  VendorStatus,
  VendorTest,
  VendorTestInput,
} from './types';

export interface CategoryMetaPatch {
  category?: string;
  support_status?: SupportStatus;
  priority?: Priority;
  tech_status?: TechStatus;
  product_status?: ProductStatus;
  description?: string;
}

export interface DemandInput {
  name: string;
  category: string;
  website: string;
  description: string;
  scenario: string;
  contact: string;
  screenshot_path: string | null;
}

function getVoterId(): string {
  try {
    const key = 'xuqiu.voter_id';
    let v = localStorage.getItem(key);
    if (!v) {
      v = `v-${crypto.randomUUID()}`;
      localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return 'v-anon';
  }
}

function normalizeCategory(row: Category): Category {
  return {
    ...row,
    category: row.category || '其他',
    support_status: row.support_status || 'unsupported',
    priority: row.priority || 'pending',
    tech_status: row.tech_status || 'not_evaluated',
    product_status: row.product_status || 'unplanned',
    description: row.description || '',
  };
}

function normalizeRecord(row: RecordRow): RecordRow {
  return {
    ...row,
    website: row.website || '',
    scenario: row.scenario || '',
    contact: row.contact || '',
    submitter_id: row.submitter_id || '',
  };
}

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

export interface CapabilityUpsertItem {
  vendor_id: string;
  category_id: string;
  support_level: SupportLevel;
  price_per_1k: number | null;
  currency: CurrencyCode;
  success_rate: number | null;
  avg_latency_sec: number | null;
  pricing_note: string;
  last_verified_at: string;
  note: string;
}

export type SupplyMode = 'cloud' | 'local';

interface DataState {
  categories: Category[];
  records: RecordRow[];
  vendors: Vendor[];
  capabilities: VendorCapability[];
  tests: VendorTest[];
  /** 始终为 true：云端建表后自动走 Supabase 实时同步，未建表时自动加载内置行业情报并支持本地编辑 */
  supplyReady: boolean;
  supplyMode: SupplyMode;
  supplyError: string | null;
  displayCurrency: CurrencyCode;
  setDisplayCurrency: (c: CurrencyCode) => void;
  usdToCny: number;
  setUsdToCny: (rate: number) => void;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  lastSync: number | null;
  notices: Notice[];
  unread: number;
  dismissNotice: (key: string) => void;
  clearUnread: () => void;
  pushNotice: (input: NoticeInput) => void;
  // 统一供应链写入方法（自动适配云端 / 内置本地模式）
  saveVendor: (input: VendorInput, existingId?: string) => Promise<{ data?: Vendor; error?: string }>;
  updateVendorStatus: (vendorId: string, status: VendorStatus) => Promise<{ error?: string }>;
  setVendorArchived: (vendorId: string, archived: boolean) => Promise<{ error?: string }>;
  saveVendorCapabilities: (
    vendorId: string,
    toUpsert: CapabilityUpsertItem[],
    toDeleteIds: string[],
  ) => Promise<{ error?: string }>;
  saveVendorTest: (
    input: VendorTestInput,
    existingId?: string,
    syncCapability?: boolean,
  ) => Promise<{ error?: string }>;
  deleteVendorTest: (testId: string) => Promise<{ error?: string }>;
  resetBaselineData: () => Promise<void>;
  // ---- 需求雷达（Captcha Radar）----
  votes: TypeVote[];
  voterId: string;
  toggleVote: (categoryId: string) => Promise<{ error?: string }>;
  updateCategoryMeta: (id: string, patch: CategoryMetaPatch) => Promise<{ error?: string }>;
  submitDemand: (
    input: DemandInput,
  ) => Promise<{ data?: { category: Category; isNew: boolean }; error?: string }>;
  importCommonTypes: () => Promise<{ imported: number; skipped: number; error?: string }>;
}

const DataContext = createContext<DataState | null>(null);

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  const msg = (err.message ?? '').toLowerCase();
  return (
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

function normalizeCapability(row: VendorCapability): VendorCapability {
  return {
    ...row,
    price_per_1k: toNum(row.price_per_1k),
    success_rate: toNum(row.success_rate),
    avg_latency_sec: toNum(row.avg_latency_sec),
  };
}

function normalizeTest(row: VendorTest): VendorTest {
  return {
    ...row,
    sample_size: toNum(row.sample_size),
    success_rate: toNum(row.success_rate),
    avg_latency_sec: toNum(row.avg_latency_sec),
  };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [capabilities, setCapabilities] = useState<VendorCapability[]>([]);
  const [tests, setTests] = useState<VendorTest[]>([]);
  const [supplyMode, setSupplyMode] = useState<SupplyMode>('local');
  const [supplyError, setSupplyError] = useState<string | null>(null);
  const [displayCurrency, setDisplayCurrencyState] = useState<CurrencyCode>(loadDisplayCurrency);
  const [usdToCny, setUsdToCnyState] = useState<number>(loadExchangeRate);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [votes, setVotes] = useState<TypeVote[]>([]);
  const [voterId] = useState(getVoterId);

  const inFlight = useRef(false);
  const pending = useRef(false);
  const timer = useRef<number | null>(null);
  const categoriesRef = useRef<Category[]>([]);
  const vendorsRef = useRef<Vendor[]>([]);
  const capabilitiesRef = useRef<VendorCapability[]>([]);
  const testsRef = useRef<VendorTest[]>([]);
  const supplyModeRef = useRef<SupplyMode>('local');
  const votesRef = useRef<TypeVote[]>([]);

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);
  useEffect(() => {
    votesRef.current = votes;
  }, [votes]);
  useEffect(() => {
    vendorsRef.current = vendors;
  }, [vendors]);
  useEffect(() => {
    capabilitiesRef.current = capabilities;
  }, [capabilities]);
  useEffect(() => {
    testsRef.current = tests;
  }, [tests]);
  useEffect(() => {
    supplyModeRef.current = supplyMode;
  }, [supplyMode]);

  const setDisplayCurrency = useCallback((c: CurrencyCode) => {
    setDisplayCurrencyState(c);
    saveDisplayCurrency(c);
  }, []);

  const setUsdToCny = useCallback((rate: number) => {
    if (!Number.isFinite(rate) || rate <= 0.1 || rate >= 100) return;
    setUsdToCnyState(rate);
    saveExchangeRate(rate);
  }, []);

  const commitLocalSupply = useCallback(
    (nextVendors: Vendor[], nextCaps: VendorCapability[], nextTests: VendorTest[]) => {
      setVendors(nextVendors);
      setCapabilities(nextCaps);
      setTests(nextTests);
      saveLocalSupply({
        version: 4,
        vendors: nextVendors,
        capabilities: nextCaps,
        tests: nextTests,
      });
    },
    [],
  );

  const load = useCallback(async () => {
    if (inFlight.current) {
      pending.current = true;
      return;
    }
    inFlight.current = true;
    try {
      const [catRes, recRes, vendorRes, capRes, testRes, voteRes] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order').order('created_at'),
        supabase.from('records').select('*').order('record_date', { ascending: false }),
        supabase.from('vendors').select('*').order('created_at', { ascending: false }),
        supabase.from('vendor_capabilities').select('*'),
        supabase
          .from('vendor_tests')
          .select('*')
          .order('test_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.from('type_votes').select('*'),
      ]);

      if (catRes.error) throw catRes.error;
      if (recRes.error) throw recRes.error;
      const loadedCategories = ((catRes.data ?? []) as Category[]).map(normalizeCategory);
      setCategories(loadedCategories);
      setRecords(((recRes.data ?? []) as RecordRow[]).map(normalizeRecord));
      // 投票表可能尚未迁移（radar-migration.sql 未执行），缺失时按空处理
      setVotes(voteRes.error ? [] : ((voteRes.data ?? []) as TypeVote[]));
      setError(null);

      // 供应链表检测：若云端尚未建表，自动无缝启用内置行业情报库（零配置直接可用）
      const supplyErrors = [vendorRes.error, capRes.error, testRes.error].filter(Boolean);
      if (supplyErrors.length > 0) {
        if (supplyErrors.some((e) => isMissingTableError(e))) {
          setSupplyMode('local');
          setSupplyError(null);
          const local = loadLocalSupply(loadedCategories);
          setVendors(local.vendors);
          setCapabilities(local.capabilities);
          setTests(local.tests);
        } else {
          setSupplyMode('local');
          setSupplyError(supplyErrors[0]?.message ?? null);
          const local = loadLocalSupply(loadedCategories);
          setVendors(local.vendors);
          setCapabilities(local.capabilities);
          setTests(local.tests);
        }
      } else {
        setSupplyMode('cloud');
        setSupplyError(null);
        const cloudVendors = (vendorRes.data ?? []) as Vendor[];
        const cloudCaps = ((capRes.data ?? []) as VendorCapability[]).map(normalizeCapability);
        const cloudTests = ((testRes.data ?? []) as VendorTest[]).map(normalizeTest);
        // 若云端刚建表但为空，仍然先展示内置基线便于开箱查看（用户点保存或一键导入即落库）
        if (cloudVendors.length === 0) {
          const local = loadLocalSupply(loadedCategories);
          setVendors(local.vendors);
          setCapabilities(local.capabilities);
          setTests(local.tests);
        } else {
          setVendors(cloudVendors);
          setCapabilities(cloudCaps);
          setTests(cloudTests);
        }
      }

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

  // ---------- 统一供应链写入（cloud 自动写 Supabase，local 自动写 localStorage）----------

  const isLocalRecord = useCallback(
    (id?: string) =>
      supplyModeRef.current === 'local' ||
      Boolean(id?.startsWith('baseline-') || id?.startsWith('verified-') || id?.startsWith('local-')),
    [],
  );

  const saveVendor = useCallback(
    async (input: VendorInput, existingId?: string): Promise<{ data?: Vendor; error?: string }> => {
      if (!isLocalRecord(existingId) && supplyModeRef.current === 'cloud') {
        const res = existingId
          ? await supabase.from('vendors').update(input).eq('id', existingId).select().single()
          : await supabase.from('vendors').insert(input).select().single();
        if (res.error) {
          return {
            error: res.error.message.includes('duplicate')
              ? `平台「${input.name}」已存在`
              : res.error.message,
          };
        }
        void load();
        return { data: res.data as Vendor };
      }

      const now = new Date().toISOString();
      const dup = vendorsRef.current.some(
        (v) =>
          !v.is_archived &&
          v.id !== existingId &&
          v.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
      );
      if (dup) return { error: `平台「${input.name}」已存在` };

      let saved: Vendor;
      let nextVendors: Vendor[];
      if (existingId) {
        const prev = vendorsRef.current.find((v) => v.id === existingId);
        if (!prev) return { error: '未找到要编辑的平台' };
        saved = { ...prev, ...input, updated_at: now };
        nextVendors = vendorsRef.current.map((v) => (v.id === existingId ? saved : v));
      } else {
        saved = {
          ...input,
          id: `local-vendor-${crypto.randomUUID()}`,
          is_archived: false,
          created_at: now,
          updated_at: now,
        };
        nextVendors = [saved, ...vendorsRef.current];
      }
      commitLocalSupply(nextVendors, capabilitiesRef.current, testsRef.current);
      return { data: saved };
    },
    [commitLocalSupply, isLocalRecord, load],
  );

  const updateVendorStatus = useCallback(
    async (vendorId: string, status: VendorStatus): Promise<{ error?: string }> => {
      if (!isLocalRecord(vendorId) && supplyModeRef.current === 'cloud') {
        const res = await supabase.from('vendors').update({ status }).eq('id', vendorId);
        if (res.error) return { error: res.error.message };
        void load();
        return {};
      }
      const now = new Date().toISOString();
      const nextVendors = vendorsRef.current.map((v) =>
        v.id === vendorId ? { ...v, status, updated_at: now } : v,
      );
      commitLocalSupply(nextVendors, capabilitiesRef.current, testsRef.current);
      return {};
    },
    [commitLocalSupply, isLocalRecord, load],
  );

  const setVendorArchived = useCallback(
    async (vendorId: string, archived: boolean): Promise<{ error?: string }> => {
      if (!isLocalRecord(vendorId) && supplyModeRef.current === 'cloud') {
        const res = await supabase
          .from('vendors')
          .update({ is_archived: archived })
          .eq('id', vendorId);
        if (res.error) return { error: res.error.message };
        void load();
        return {};
      }
      const now = new Date().toISOString();
      const nextVendors = vendorsRef.current.map((v) =>
        v.id === vendorId ? { ...v, is_archived: archived, updated_at: now } : v,
      );
      commitLocalSupply(nextVendors, capabilitiesRef.current, testsRef.current);
      return {};
    },
    [commitLocalSupply, isLocalRecord, load],
  );

  const saveVendorCapabilities = useCallback(
    async (
      vendorId: string,
      toUpsert: CapabilityUpsertItem[],
      toDeleteIds: string[],
    ): Promise<{ error?: string }> => {
      if (!isLocalRecord(vendorId) && supplyModeRef.current === 'cloud') {
        if (toUpsert.length > 0) {
          const res = await supabase
            .from('vendor_capabilities')
            .upsert(toUpsert, { onConflict: 'vendor_id,category_id' });
          if (res.error) return { error: res.error.message };
        }
        if (toDeleteIds.length > 0) {
          const res = await supabase.from('vendor_capabilities').delete().in('id', toDeleteIds);
          if (res.error) return { error: res.error.message };
        }
        void load();
        return {};
      }

      const now = new Date().toISOString();
      const deleteSet = new Set(toDeleteIds);
      const remaining = capabilitiesRef.current.filter((c) => !deleteSet.has(c.id));
      const byKey = new Map(remaining.map((c) => [`${c.vendor_id}:${c.category_id}`, c]));

      for (const item of toUpsert) {
        const k = `${item.vendor_id}:${item.category_id}`;
        const prev = byKey.get(k);
        byKey.set(
          k,
          prev
            ? { ...prev, ...item, updated_at: now }
            : {
                ...item,
                id: `local-cap-${crypto.randomUUID()}`,
                created_at: now,
                updated_at: now,
              },
        );
      }
      commitLocalSupply(vendorsRef.current, [...byKey.values()], testsRef.current);
      return {};
    },
    [commitLocalSupply, isLocalRecord, load],
  );

  const saveVendorTest = useCallback(
    async (
      input: VendorTestInput,
      existingId?: string,
      syncCapability = false,
    ): Promise<{ error?: string }> => {
      if (!isLocalRecord(input.vendor_id) && supplyModeRef.current === 'cloud') {
        const res = existingId
          ? await supabase.from('vendor_tests').update(input).eq('id', existingId)
          : await supabase.from('vendor_tests').insert(input);
        if (res.error) return { error: res.error.message };

        if (
          syncCapability &&
          input.category_id &&
          (input.success_rate !== null || input.avg_latency_sec !== null)
        ) {
          const existingCap = capabilitiesRef.current.find(
            (c) => c.vendor_id === input.vendor_id && c.category_id === input.category_id,
          );
          const vendor = vendorsRef.current.find((v) => v.id === input.vendor_id);
          if (existingCap) {
            await supabase
              .from('vendor_capabilities')
              .update({
                ...(input.success_rate !== null ? { success_rate: input.success_rate } : {}),
                ...(input.avg_latency_sec !== null
                  ? { avg_latency_sec: input.avg_latency_sec }
                  : {}),
                last_verified_at: input.test_date,
              })
              .eq('id', existingCap.id);
          } else {
            await supabase.from('vendor_capabilities').upsert(
              {
                vendor_id: input.vendor_id,
                category_id: input.category_id,
                support_level: input.stability_status === 'stable' ? 'supported' : 'beta',
                currency: vendor?.region === 'domestic' ? 'CNY' : 'USD',
                success_rate: input.success_rate,
                avg_latency_sec: input.avg_latency_sec,
                last_verified_at: input.test_date,
              },
              { onConflict: 'vendor_id,category_id' },
            );
          }
        }
        void load();
        return {};
      }

      const now = new Date().toISOString();
      let nextTests: VendorTest[];
      if (existingId) {
        nextTests = testsRef.current.map((t) =>
          t.id === existingId ? { ...t, ...input, updated_at: now } : t,
        );
      } else {
        const created: VendorTest = {
          ...input,
          id: `local-test-${crypto.randomUUID()}`,
          created_at: now,
          updated_at: now,
        };
        nextTests = [created, ...testsRef.current];
      }
      nextTests.sort((a, b) => b.test_date.localeCompare(a.test_date));

      let nextCaps = capabilitiesRef.current;
      if (
        syncCapability &&
        input.category_id &&
        (input.success_rate !== null || input.avg_latency_sec !== null)
      ) {
        const idx = nextCaps.findIndex(
          (c) => c.vendor_id === input.vendor_id && c.category_id === input.category_id,
        );
        if (idx >= 0) {
          nextCaps = nextCaps.map((c, i) =>
            i === idx
              ? {
                  ...c,
                  success_rate: input.success_rate ?? c.success_rate,
                  avg_latency_sec: input.avg_latency_sec ?? c.avg_latency_sec,
                  last_verified_at: input.test_date,
                  updated_at: now,
                }
              : c,
          );
        } else {
          const vendor = vendorsRef.current.find((v) => v.id === input.vendor_id);
          nextCaps = [
            ...nextCaps,
            {
              id: `local-cap-${crypto.randomUUID()}`,
              vendor_id: input.vendor_id,
              category_id: input.category_id,
              support_level: input.stability_status === 'stable' ? 'supported' : 'beta',
              price_per_1k: null,
              currency: vendor?.region === 'domestic' ? 'CNY' : 'USD',
              success_rate: input.success_rate,
              avg_latency_sec: input.avg_latency_sec,
              pricing_note: '',
              last_verified_at: input.test_date,
              note: '',
              created_at: now,
              updated_at: now,
            },
          ];
        }
      }

      commitLocalSupply(vendorsRef.current, nextCaps, nextTests);
      return {};
    },
    [commitLocalSupply, isLocalRecord, load],
  );

  const deleteVendorTest = useCallback(
    async (testId: string): Promise<{ error?: string }> => {
      if (!isLocalRecord(testId) && supplyModeRef.current === 'cloud') {
        const res = await supabase.from('vendor_tests').delete().eq('id', testId);
        if (res.error) return { error: res.error.message };
        void load();
        return {};
      }
      const nextTests = testsRef.current.filter((t) => t.id !== testId);
      commitLocalSupply(vendorsRef.current, capabilitiesRef.current, nextTests);
      return {};
    },
    [commitLocalSupply, isLocalRecord, load],
  );

  const resetBaselineData = useCallback(async () => {
    clearLocalSupply();
    const fresh = buildMarketBaseline(categoriesRef.current);
    commitLocalSupply(fresh.vendors, fresh.capabilities, fresh.tests);
  }, [commitLocalSupply]);

  // ---------- 需求雷达（Captcha Radar）----------

  const toggleVote = useCallback(
    async (categoryId: string): Promise<{ error?: string }> => {
      const existing = votesRef.current.find(
        (v) => v.category_id === categoryId && v.voter_id === voterId,
      );
      const res = existing
        ? await supabase.from('type_votes').delete().eq('id', existing.id)
        : await supabase.from('type_votes').insert({ category_id: categoryId, voter_id: voterId });
      if (res.error) return { error: res.error.message };
      void load();
      return {};
    },
    [load, voterId],
  );

  const updateCategoryMeta = useCallback(
    async (id: string, patch: CategoryMetaPatch): Promise<{ error?: string }> => {
      const res = await supabase.from('categories').update(patch).eq('id', id);
      if (res.error) return { error: res.error.message };
      void load();
      return {};
    },
    [load],
  );

  const submitDemand = useCallback(
    async (
      input: DemandInput,
    ): Promise<{ data?: { category: Category; isNew: boolean }; error?: string }> => {
      const name = input.name.trim();
      if (!name) return { error: '请填写验证码名称或服务商' };

      let category = categoriesRef.current.find(
        (c) => !c.is_deleted && c.name.toLowerCase() === name.toLowerCase(),
      );
      let isNew = false;

      if (!category) {
        const maxOrder = categoriesRef.current.reduce((m, c) => Math.max(m, c.sort_order), 0);
        const res = await supabase
          .from('categories')
          .insert({
            name,
            category: input.category || '其他',
            description: input.description.trim(),
            support_status: 'unsupported',
            priority: 'pending',
            tech_status: 'not_evaluated',
            product_status: 'unplanned',
            sort_order: maxOrder + 1,
          })
          .select()
          .single();
        if (res.error) {
          return {
            error: res.error.message.includes('duplicate')
              ? `类型「${name}」已存在`
              : res.error.message,
          };
        }
        category = normalizeCategory(res.data as Category);
        isNew = true;
      }

      const recRes = await supabase.from('records').insert({
        record_date: todayISO(),
        customer_account: input.contact.trim(),
        category_id: category.id,
        description: input.description.trim(),
        screenshot_path: input.screenshot_path,
        result: 'pending',
        remark: '',
        website: input.website.trim(),
        scenario: input.scenario,
        contact: input.contact.trim(),
        submitter_id: voterId,
      });
      if (recRes.error) return { error: recRes.error.message };

      void load();
      return { data: { category, isNew } };
    },
    [load, voterId],
  );

  const importCommonTypes = useCallback(async (): Promise<{
    imported: number;
    skipped: number;
    error?: string;
  }> => {
    const existing = new Set(
      categoriesRef.current.filter((c) => !c.is_deleted).map((c) => c.name.trim().toLowerCase()),
    );
    const toInsert = COMMON_TYPES.filter((t) => !existing.has(t.name.trim().toLowerCase()));
    const skipped = COMMON_TYPES.length - toInsert.length;
    if (toInsert.length === 0) return { imported: 0, skipped };

    const maxOrder = categoriesRef.current.reduce((m, c) => Math.max(m, c.sort_order), 0);
    const rows = toInsert.map((t, i) => ({ ...t, sort_order: maxOrder + 1 + i }));
    const res = await supabase.from('categories').insert(rows);
    if (res.error) return { imported: 0, skipped, error: res.error.message };

    void load();
    return { imported: toInsert.length, skipped };
  }, [load]);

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendors' }, scheduleRefresh)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vendor_capabilities' },
        scheduleRefresh,
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendor_tests' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'type_votes' }, scheduleRefresh)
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
      vendors,
      capabilities,
      tests,
      supplyReady: true,
      supplyMode,
      supplyError,
      displayCurrency,
      setDisplayCurrency,
      usdToCny,
      setUsdToCny,
      loading,
      error,
      refresh: load,
      lastSync,
      notices,
      unread,
      dismissNotice,
      clearUnread,
      pushNotice,
      saveVendor,
      updateVendorStatus,
      setVendorArchived,
      saveVendorCapabilities,
      saveVendorTest,
      deleteVendorTest,
      resetBaselineData,
      votes,
      voterId,
      toggleVote,
      updateCategoryMeta,
      submitDemand,
      importCommonTypes,
    }),
    [
      categories,
      records,
      vendors,
      capabilities,
      tests,
      supplyMode,
      supplyError,
      displayCurrency,
      setDisplayCurrency,
      usdToCny,
      setUsdToCny,
      loading,
      error,
      load,
      lastSync,
      notices,
      unread,
      dismissNotice,
      clearUnread,
      pushNotice,
      saveVendor,
      updateVendorStatus,
      setVendorArchived,
      saveVendorCapabilities,
      saveVendorTest,
      deleteVendorTest,
      resetBaselineData,
      votes,
      voterId,
      toggleVote,
      updateCategoryMeta,
      submitDemand,
      importCommonTypes,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
