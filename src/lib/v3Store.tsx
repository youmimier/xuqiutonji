import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { supabase, todayISO } from './supabase';
import { useData } from './store';
import { VERIFIED_AUDIT_DATE } from './marketBaseline';
import {
  ROLE_PERMISSIONS,
  loadActiveRole,
  saveActiveRole,
  type RolePermissions,
  type UserRole,
} from './rbac';
import type { Category, RecordRow, Vendor, VendorCapability } from './types';
import type {
  AuditLog,
  CategoryTaxonomyMeta,
  DecisionLog,
  DiscoveryInput,
  DiscoveryStatus,
  DiscoverySubmission,
  EvidenceInput,
  EvidenceRecord,
  EvidenceVerdict,
  RoadmapInput,
  RoadmapItem,
  RoadmapStatus,
} from './v3Types';

const V3_STORAGE_KEY = 'captcha-intel:v3-data:v1';

export interface MergedRecordArchive {
  id: string;
  primary_record_id: string;
  category_id: string;
  merged_at: string;
  merged_by: string;
  reason: string;
  original_records: RecordRow[];
}

interface V3Persisted {
  discoveries: DiscoverySubmission[];
  taxonomy: Record<string, CategoryTaxonomyMeta>;
  evidences: EvidenceRecord[];
  roadmap: RoadmapItem[];
  decisions: DecisionLog[];
  audits: AuditLog[];
  mergedArchives: MergedRecordArchive[];
  seededEvidenceVersion: number;
  seededRoadmapVersion: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(v?: string | null): v is string {
  return Boolean(v && UUID_RE.test(v));
}

const INITIAL_VERIFIED_ROADMAP_RULES: Array<{
  match: string[];
  status: RoadmapStatus;
  priority: 'p0' | 'p1' | 'p2' | 'pending';
  solution_approach: string;
  tech_assessment: string;
  decision_reason: string;
}> = [
  {
    match: ['滑块'],
    status: 'tech_verify',
    priority: 'p0',
    solution_approach: 'Token 主力 CapMonster ($1.20/1k) + 2Captcha/Anti-Captcha 备切；自驱浏览器降本可选云码 (¥8–10/1k)',
    tech_assessment: '官方已明确覆盖 GeeTest/易盾/腾讯/DataDome；各家未公开真实 P95，需内部 20 次冒烟压测核验',
    decision_reason: '高频 P0 需求，文档核验已过关，进入技术实测阶段',
  },
  {
    match: ['图标'],
    status: 'tech_verify',
    priority: 'p0',
    solution_approach: 'CapMonster / CapSolver GeeTest 图标点选主力 + 云码/图鉴坐标降本',
    tech_assessment: 'CapSolver 覆盖 GeeTest 图标点选但缺易盾/腾讯；需按风控厂商分流实测',
    decision_reason: 'P0 需求，待完成极验与易盾两路实测对比后定型',
  },
  {
    match: ['文字'],
    status: 'tech_verify',
    priority: 'p0',
    solution_approach: 'CapMonster 易盾文字点选 / 2Captcha Coordinates / 超级鹰与云码坐标降本',
    tech_assessment: 'CapSolver 缺少完整中文文字点选；YesCaptcha 无 P0 接口',
    decision_reason: 'P0 需求，须在三家主力与国内坐标路线间完成压测选型',
  },
  {
    match: ['长按'],
    status: 'evaluating',
    priority: 'p1',
    solution_approach: 'EzCaptcha PerimeterX Press&Hold ($2.0/1k) + 6 家专项渠道候选',
    tech_assessment: '2Captcha 价格接口虽列 $2.99 但官方页明确不可用，不能采信；EzCaptcha 为唯一新核验通用报价',
    decision_reason: '待结合实际业务量评估是否先接入 EzCaptcha 跑小流量测试',
  },
  {
    match: ['反爬', 'waf'],
    status: 'deferred',
    priority: 'p2',
    solution_approach: 'Imperva x-d-token 上游现成方案（需 HTTP/SOCKS5 代理实测验证越南航空）',
    tech_assessment: '工单 i77 评估：上游成本约 11 点、售 25 点，未实测，大概率需代理且通过率不确定',
    decision_reason: '近两月约 890 单中仅客户 56177 提及，暂先不做；待测试代理到位或需求增加再复评',
  },
  {
    match: ['二维码'],
    status: 'evaluating',
    priority: 'p2',
    solution_approach: 'Anti-Captcha reCAPTCHA QR 原生人工支持（约 50% worker 初始可解）',
    tech_assessment: '仅 Anti-Captcha 有官方文档确认原生支持，需实测响应耗时与通过率',
    decision_reason: '小众长尾需求，待评估投入产出比后再定排期',
  },
];

function hydrateInitialRoadmap(categories: Category[]): RoadmapItem[] {
  const now = `${VERIFIED_AUDIT_DATE}T12:00:00Z`;
  const out: RoadmapItem[] = [];
  for (const c of categories) {
    if (c.is_deleted) continue;
    const lower = c.name.toLowerCase();
    const hit = INITIAL_VERIFIED_ROADMAP_RULES.find((r) => r.match.some((k) => lower.includes(k)));
    if (!hit) continue;
    out.push({
      id: `rm-init-${c.id}`,
      category_id: c.id,
      status: hit.status,
      priority: hit.priority,
      commercial_score: null,
      feasibility_score: null,
      tech_assessment: hit.tech_assessment,
      solution_approach: hit.solution_approach,
      owner: '',
      target_version: '',
      eta_date: null,
      launched_version: '',
      launched_at: null,
      decision_maker: '2026-12-16 调研基线',
      decision_reason: hit.decision_reason,
      created_at: now,
      updated_at: now,
    });
  }
  return out;
}

const DEFAULT_TAXONOMY_RULES: Array<{
  match: string[];
  en_name: string;
  risk_provider: string;
  interaction_form: string;
  aliases: string[];
}> = [
  {
    match: ['滑块'],
    en_name: 'Slider Image CAPTCHA',
    risk_provider: 'GeeTest 极验 / 网易易盾 / 腾讯防水墙 / DataDome',
    interaction_form: '滑块拼图',
    aliases: ['滑块', '滑块验证', '缺口滑块', 'Slider', 'GeeTest Slide'],
  },
  {
    match: ['图标'],
    en_name: 'Icon Click CAPTCHA',
    risk_provider: 'GeeTest 极验 / 网易易盾 / 数美',
    interaction_form: '图标点选',
    aliases: ['图标点选', '图形点选', 'Icon Click', '选图点选'],
  },
  {
    match: ['文字'],
    en_name: 'Text Click CAPTCHA',
    risk_provider: '网易易盾 / 数美 / 顶象',
    interaction_form: '文字点选',
    aliases: ['文字点选', '汉字点选', '语序点选', 'Text Click'],
  },
  {
    match: ['谷歌', '手势'],
    en_name: 'Google reCAPTCHA Hand Gesture',
    risk_provider: 'Google (reCAPTCHA)',
    interaction_form: '手势/生物验证',
    aliases: ['谷歌手势', 'reCAPTCHA Gesture', '相机手势验证'],
  },
  {
    match: ['二维码'],
    en_name: 'QR Code Human Verification',
    risk_provider: 'Google (reCAPTCHA) / 业务定制',
    interaction_form: '二维码验证',
    aliases: ['二维码验证', 'QR CAPTCHA', 'reCAPTCHA QR', '扫码验证'],
  },
  {
    match: ['3d', '混合'],
    en_name: '3D Mixed Spatial Reasoning',
    risk_provider: 'Arkose Labs (FunCaptcha) / 网易易盾',
    interaction_form: '3D/空间推理',
    aliases: ['3D验证', '空间推理', 'FunCaptcha', 'Arkose'],
  },
  {
    match: ['拼图'],
    en_name: 'Jigsaw Puzzle CAPTCHA',
    risk_provider: 'GeeTest 极验 / 网易易盾 / Capy',
    interaction_form: '滑块拼图',
    aliases: ['拼图验证', 'Capy Puzzle', '六宫格拼图', 'Jigsaw'],
  },
  {
    match: ['拖拽'],
    en_name: 'Drag & Drop CAPTCHA',
    risk_provider: '未知/通用',
    interaction_form: '拖拽/旋转',
    aliases: ['拖拽验证', 'Drag and Drop', '拖动拼图'],
  },
  {
    match: ['轨迹'],
    en_name: 'Trajectory Drawing CAPTCHA',
    risk_provider: '网易易盾 / 未知/通用',
    interaction_form: '轨迹绘制',
    aliases: ['轨迹验证', '一笔画', 'DrawAround', '路径绘制'],
  },
  {
    match: ['长按', 'perimeterx', 'human'],
    en_name: 'Press & Hold (HUMAN / PerimeterX)',
    risk_provider: 'HUMAN (PerimeterX)',
    interaction_form: '长按人机',
    aliases: ['长按验证', 'PerimeterX', 'HUMAN', 'Press and Hold', 'PX'],
  },
  {
    match: ['反爬', 'waf', 'imperva'],
    en_name: 'Anti-Bot / WAF Token (Imperva / Akamai / Kasada)',
    risk_provider: 'Imperva (Incapsula/Distil) / Akamai / Kasada',
    interaction_form: '无感/WAF令牌',
    aliases: ['WAF令牌', 'Imperva', 'Incapsula', 'Distil', 'x-d-token', 'reese84'],
  },
];

function extractFirstUrl(raw?: string): string {
  if (!raw) return '';
  const m = raw.match(/https?:\/\/[^\s（()）;；]+/);
  if (m) return m[0];
  if (raw.includes('.') && !raw.includes(' ')) return `https://${raw}`;
  return '';
}

function hydrateOfficialEvidences(
  vendors: Vendor[],
  capabilities: VendorCapability[],
): EvidenceRecord[] {
  const out: EvidenceRecord[] = [];
  const seenVendor = new Set<string>();

  for (const v of vendors) {
    if (v.is_archived || seenVendor.has(v.id)) continue;
    seenVendor.add(v.id);
    const url = extractFirstUrl(v.price_url || v.docs_url || v.website);
    if (!url) continue;

    const vCaps = capabilities.filter((c) => c.vendor_id === v.id);
    const hasConfirmed = vCaps.some(
      (c) => c.support_level === 'strong' || c.support_level === 'supported',
    );
    const hasPartial = vCaps.some((c) => c.support_level === 'beta');
    const verdict: EvidenceVerdict = hasConfirmed
      ? 'official_supported'
      : hasPartial
        ? 'official_partial'
        : 'undisclosed';

    out.push({
      id: `ev-init-${v.id}`,
      vendor_id: v.id,
      category_id: null,
      source_type: 'official_docs',
      source_url: url,
      verified_at: VERIFIED_AUDIT_DATE,
      verifier: '2026-12-16 批量核验',
      product_version: v.batch || '官方文档',
      verdict,
      next_review_date: '2027-01-16',
      summary: v.summary || v.billing_refund || '官方价格页与开发文档核验',
      created_at: `${VERIFIED_AUDIT_DATE}T10:00:00Z`,
    });
  }
  return out;
}

function buildDefaultTaxonomy(
  categories: Category[],
  existing: Record<string, CategoryTaxonomyMeta>,
): Record<string, CategoryTaxonomyMeta> {
  const next = { ...existing };
  const now = new Date().toISOString();
  for (const c of categories) {
    if (next[c.id]) continue;
    const lower = c.name.toLowerCase();
    const hit = DEFAULT_TAXONOMY_RULES.find((r) => r.match.some((k) => lower.includes(k)));
    if (hit) {
      next[c.id] = {
        category_id: c.id,
        en_name: hit.en_name,
        risk_provider: hit.risk_provider,
        interaction_form: hit.interaction_form,
        aliases: hit.aliases,
        updated_at: now,
      };
    }
  }
  return next;
}

function loadPersisted(): V3Persisted {
  try {
    const raw = localStorage.getItem(V3_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<V3Persisted>;
      return {
        discoveries: Array.isArray(p.discoveries) ? p.discoveries : [],
        taxonomy: p.taxonomy && typeof p.taxonomy === 'object' ? p.taxonomy : {},
        evidences: Array.isArray(p.evidences) ? p.evidences : [],
        roadmap: Array.isArray(p.roadmap) ? p.roadmap : [],
        decisions: Array.isArray(p.decisions) ? p.decisions : [],
        audits: Array.isArray(p.audits) ? p.audits : [],
        mergedArchives: Array.isArray(p.mergedArchives) ? p.mergedArchives : [],
        seededEvidenceVersion: typeof p.seededEvidenceVersion === 'number' ? p.seededEvidenceVersion : 0,
        seededRoadmapVersion: typeof p.seededRoadmapVersion === 'number' ? p.seededRoadmapVersion : 0,
      };
    }
  } catch {
    // ignore
  }
  return {
    discoveries: [],
    taxonomy: {},
    evidences: [],
    roadmap: [],
    decisions: [],
    audits: [],
    mergedArchives: [],
    seededEvidenceVersion: 0,
    seededRoadmapVersion: 0,
  };
}

function savePersisted(data: V3Persisted) {
  try {
    localStorage.setItem(V3_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export interface PriorityScoreResult {
  demandStrength: number; // 0-100
  growthTrend: number; // 0-100
  commercialValue: number | null; // 0-100 or null
  techFeasibility: number | null; // 0-100 or null
  /** 仅当商业价值与技术可行性都已评分时才得出综合分；缺项返回 null 显示「待评估」 */
  total: number | null;
}

/**
 * 3.0 需求优先级评分口径：
 * 需求强度 30% + 增长趋势 25% + 商业价值 25% + 技术可行性 20%
 * 缺少数据时返回 null（「待评估」），不得将未知值默认为高分。
 */
export function computePriorityScore(
  categoryId: string,
  records: RecordRow[],
  roadmapItem?: RoadmapItem,
): PriorityScoreResult {
  const catRecords = records.filter((r) => r.category_id === categoryId);
  const maxMentions = Math.max(
    1,
    ...Object.values(
      records.reduce<Record<string, number>>((acc, r) => {
        acc[r.category_id] = (acc[r.category_id] ?? 0) + 1;
        return acc;
      }, {}),
    ),
  );
  const demandStrength = Math.min(100, Math.round((catRecords.length / maxMentions) * 100));

  const cutoff7 = new Date(Date.now() + 8 * 3600 * 1000 - 6 * 86400 * 1000).toISOString().slice(0, 10);
  const cutoff30 = new Date(Date.now() + 8 * 3600 * 1000 - 29 * 86400 * 1000).toISOString().slice(0, 10);
  const recent7 = catRecords.filter((r) => r.record_date >= cutoff7).length;
  const recent30 = catRecords.filter((r) => r.record_date >= cutoff30).length;
  const growthTrend =
    recent30 === 0
      ? 0
      : Math.min(100, Math.round((recent7 / Math.max(1, recent30)) * 100 * 1.4));

  const commercialValue = roadmapItem?.commercial_score ?? null;
  const techFeasibility = roadmapItem?.feasibility_score ?? null;

  const total =
    commercialValue !== null && techFeasibility !== null
      ? Math.round(
          demandStrength * 0.3 +
            growthTrend * 0.25 +
            commercialValue * 0.25 +
            techFeasibility * 0.2,
        )
      : null;

  return {
    demandStrength,
    growthTrend,
    commercialValue,
    techFeasibility,
    total,
  };
}

interface V3ContextValue {
  v3Mode: 'cloud' | 'local';
  role: UserRole;
  setRole: (role: UserRole) => void;
  permissions: RolePermissions;
  discoveries: DiscoverySubmission[];
  taxonomy: Record<string, CategoryTaxonomyMeta>;
  evidences: EvidenceRecord[];
  roadmap: RoadmapItem[];
  decisions: DecisionLog[];
  audits: AuditLog[];
  mergedArchives: MergedRecordArchive[];
  pendingDiscoveryCount: number;
  findSimilarCategories: (query: string) => Array<{ category: Category; reason: string }>;
  addDiscovery: (input: DiscoveryInput) => DiscoverySubmission;
  updateDiscovery: (
    id: string,
    patch: Partial<Pick<DiscoverySubmission, 'status' | 'reviewer' | 'review_note' | 'linked_category_id' | 'risk_provider' | 'interaction_form'>>,
    actor?: string,
  ) => void;
  batchUpdateDiscoveries: (ids: string[], status: DiscoveryStatus, actor?: string) => void;
  catalogDiscovery: (id: string, actor?: string) => Promise<{ categoryId?: string; error?: string }>;
  saveTaxonomyMeta: (meta: Omit<CategoryTaxonomyMeta, 'updated_at'>, actor?: string) => void;
  addEvidence: (input: EvidenceInput) => EvidenceRecord;
  deleteEvidence: (id: string) => void;
  upsertRoadmapItem: (input: RoadmapInput, actor?: string) => RoadmapItem;
  transitionRoadmapStatus: (
    categoryId: string,
    nextStatus: RoadmapStatus,
    actor: string,
    reason: string,
    extra?: Partial<Pick<RoadmapItem, 'launched_version' | 'launched_at' | 'target_version' | 'owner'>>,
  ) => void;
  mergeDuplicateRecords: (
    primary: RecordRow,
    duplicates: RecordRow[],
    reason: string,
    actor?: string,
  ) => Promise<{ error?: string }>;
  appendAuditLog: (log: Omit<AuditLog, 'id' | 'created_at'>) => void;
}

const V3Context = createContext<V3ContextValue | null>(null);

export function V3Provider({ children }: { children: ReactNode }) {
  const { categories, vendors, capabilities, refresh, pushNotice } = useData();
  const [state, setState] = useState<V3Persisted>(() => loadPersisted());
  const [v3Mode, setV3Mode] = useState<'cloud' | 'local'>('local');
  const [role, setRoleState] = useState<UserRole>(() => loadActiveRole());

  const setRole = useCallback((next: UserRole) => {
    setRoleState(next);
    saveActiveRole(next);
  }, []);

  const permissions = useMemo(() => ROLE_PERMISSIONS[role], [role]);

  // 自动探测 Supabase 3.0 表是否已建好；已建则切换多人云端实时同步，未建则无感走本地存储
  const fetchCloudV3 = useCallback(async () => {
    const probe = await supabase.from('roadmap_items').select('id').limit(1);
    if (probe.error) {
      setV3Mode('local');
      return false;
    }
    setV3Mode('cloud');
    const [discRes, aliasRes, evRes, rmRes, decRes, audRes] = await Promise.all([
      supabase
        .from('discovery_submissions')
        .select('*')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(300),
      supabase
        .from('category_aliases')
        .select('*')
        .eq('is_deleted', false)
        .limit(500),
      supabase
        .from('evidence_records')
        .select('*')
        .eq('is_deleted', false)
        .order('verified_at', { ascending: false })
        .limit(400),
      supabase
        .from('roadmap_items')
        .select('*')
        .eq('is_deleted', false)
        .order('updated_at', { ascending: false })
        .limit(200),
      supabase
        .from('decision_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

    setState((prev) => {
      const nextTaxonomy: Record<string, CategoryTaxonomyMeta> = { ...prev.taxonomy };
      if (!aliasRes.error && Array.isArray(aliasRes.data)) {
        const grouped = new Map<string, CategoryTaxonomyMeta>();
        for (const row of aliasRes.data as Array<{
          category_id: string;
          alias: string;
          risk_provider: string;
          interaction_form: string;
          en_name: string;
          updated_at: string;
        }>) {
          const cur = grouped.get(row.category_id) ?? {
            category_id: row.category_id,
            en_name: row.en_name || '',
            risk_provider: row.risk_provider || '',
            interaction_form: row.interaction_form || '',
            aliases: [],
            updated_at: row.updated_at || new Date().toISOString(),
          };
          if (row.alias && !cur.aliases.includes(row.alias)) cur.aliases.push(row.alias);
          if (row.en_name) cur.en_name = row.en_name;
          if (row.risk_provider) cur.risk_provider = row.risk_provider;
          if (row.interaction_form) cur.interaction_form = row.interaction_form;
          grouped.set(row.category_id, cur);
        }
        for (const [cid, meta] of grouped) nextTaxonomy[cid] = meta;
      }

      const initEvidences = prev.evidences.filter((e) => e.id.startsWith('ev-init-'));
      const cloudEvidences = !evRes.error && Array.isArray(evRes.data) ? (evRes.data as EvidenceRecord[]) : prev.evidences;
      const mergedEvidences = [
        ...cloudEvidences,
        ...initEvidences.filter((ie) => !cloudEvidences.some((ce) => ce.id === ie.id)),
      ];

      const next: V3Persisted = {
        ...prev,
        discoveries: !discRes.error && Array.isArray(discRes.data)
          ? (discRes.data as DiscoverySubmission[])
          : prev.discoveries,
        taxonomy: nextTaxonomy,
        evidences: mergedEvidences,
        roadmap: !rmRes.error && Array.isArray(rmRes.data) && rmRes.data.length > 0
          ? (rmRes.data as RoadmapItem[])
          : prev.roadmap,
        decisions: !decRes.error && Array.isArray(decRes.data)
          ? (decRes.data as DecisionLog[])
          : prev.decisions,
        audits: !audRes.error && Array.isArray(audRes.data)
          ? (audRes.data as AuditLog[])
          : prev.audits,
      };
      savePersisted(next);
      return next;
    });
    return true;
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void fetchCloudV3().then((isCloud) => {
      if (!isCloud) return;
      channel = supabase
        .channel('v3-realtime-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'discovery_submissions' }, () => {
          void fetchCloudV3();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'evidence_records' }, () => {
          void fetchCloudV3();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'roadmap_items' }, () => {
          void fetchCloudV3();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'decision_logs' }, () => {
          void fetchCloudV3();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'audit_logs' }, () => {
          void fetchCloudV3();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'category_aliases' }, () => {
          void fetchCloudV3();
        })
        .subscribe();
    });
    return () => {
      if (channel) void supabase.removeChannel(channel);
    };
  }, [fetchCloudV3]);

  // 自动补齐默认分类别名/风控厂商映射 + 官方核验初始证据 + 首版已核验路线图底稿（不覆盖用户后续修改）
  useEffect(() => {
    if (categories.length === 0 && vendors.length === 0) return;
    setState((prev) => {
      let changed = false;
      const nextTaxonomy = buildDefaultTaxonomy(categories, prev.taxonomy);
      if (Object.keys(nextTaxonomy).length !== Object.keys(prev.taxonomy).length) {
        changed = true;
      }
      let nextEvidences = prev.evidences;
      let nextSeedVer = prev.seededEvidenceVersion;
      if (prev.seededEvidenceVersion < 1 && vendors.length > 0) {
        const seeded = hydrateOfficialEvidences(vendors, capabilities);
        if (seeded.length > 0) {
          const existingIds = new Set(prev.evidences.map((e) => e.id));
          nextEvidences = [...prev.evidences, ...seeded.filter((s) => !existingIds.has(s.id))];
          nextSeedVer = 1;
          changed = true;
        }
      }
      let nextRoadmap = prev.roadmap;
      let nextRoadmapSeedVer = prev.seededRoadmapVersion;
      if (prev.seededRoadmapVersion < 1 && prev.roadmap.length === 0 && categories.length > 0) {
        const seededRm = hydrateInitialRoadmap(categories);
        if (seededRm.length > 0) {
          nextRoadmap = seededRm;
          nextRoadmapSeedVer = 1;
          changed = true;
        }
      }
      if (!changed) return prev;
      const updated: V3Persisted = {
        ...prev,
        taxonomy: nextTaxonomy,
        evidences: nextEvidences,
        roadmap: nextRoadmap,
        seededEvidenceVersion: nextSeedVer,
        seededRoadmapVersion: nextRoadmapSeedVer,
      };
      savePersisted(updated);
      return updated;
    });
  }, [categories, vendors, capabilities]);

  const mutate = useCallback((updater: (prev: V3Persisted) => V3Persisted) => {
    setState((prev) => {
      const next = updater(prev);
      savePersisted(next);
      return next;
    });
  }, []);

  const appendAuditLog = useCallback(
    (log: Omit<AuditLog, 'id' | 'created_at'>) => {
      const entry: AuditLog = {
        ...log,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      mutate((prev) => ({
        ...prev,
        audits: [entry, ...prev.audits].slice(0, 200),
      }));
      if (v3Mode === 'cloud') {
        void supabase.from('audit_logs').insert(entry);
      }
    },
    [mutate, v3Mode],
  );

  const findSimilarCategories = useCallback(
    (query: string): Array<{ category: Category; reason: string }> => {
      const q = query.trim().toLowerCase();
      if (q.length < 2) return [];
      const active = categories.filter((c) => !c.is_deleted);
      const hits: Array<{ category: Category; reason: string }> = [];

      for (const cat of active) {
        const nameLower = cat.name.toLowerCase();
        if (nameLower === q) {
          hits.push({ category: cat, reason: '名称完全一致' });
          continue;
        }
        if (nameLower.includes(q) || q.includes(nameLower)) {
          hits.push({ category: cat, reason: '名称高度相似' });
          continue;
        }
        const meta = state.taxonomy[cat.id];
        if (meta) {
          if (meta.en_name && (meta.en_name.toLowerCase().includes(q) || q.includes(meta.en_name.toLowerCase()))) {
            hits.push({ category: cat, reason: `匹配英文名：${meta.en_name}` });
            continue;
          }
          const matchedAlias = meta.aliases.find(
            (a) => a.toLowerCase() === q || a.toLowerCase().includes(q) || q.includes(a.toLowerCase()),
          );
          if (matchedAlias) {
            hits.push({ category: cat, reason: `匹配别名：${matchedAlias}` });
          }
        }
      }
      return hits.slice(0, 5);
    },
    [categories, state.taxonomy],
  );

  const addDiscovery = useCallback(
    (input: DiscoveryInput): DiscoverySubmission => {
      const now = new Date().toISOString();
      const row: DiscoverySubmission = {
        ...input,
        id: crypto.randomUUID(),
        status: 'pending',
        linked_category_id: null,
        reviewer: '',
        review_note: '',
        created_at: now,
        updated_at: now,
      };
      mutate((prev) => ({
        ...prev,
        discoveries: [row, ...prev.discoveries],
        audits: [
          {
            id: crypto.randomUUID(),
            entity_type: 'discovery' as const,
            entity_id: row.id,
            entity_name: row.proposed_name,
            action: '提交新类型发现',
            actor: row.submitter || '内部成员',
            detail: row.target_website ? `目标网站：${row.target_website}` : row.description.slice(0, 60),
            created_at: now,
          },
          ...prev.audits,
        ].slice(0, 200),
      }));
      if (v3Mode === 'cloud') {
        void supabase.from('discovery_submissions').insert({
          id: row.id,
          proposed_name: row.proposed_name,
          source: row.source,
          target_website: row.target_website,
          risk_provider: row.risk_provider,
          interaction_form: row.interaction_form,
          description: row.description,
          screenshot_path: row.screenshot_path,
          submitter: row.submitter,
          customer_account: row.customer_account,
          reference_url: row.reference_url,
          status: row.status,
        });
        void supabase.from('audit_logs').insert({
          entity_type: 'discovery',
          entity_id: row.id,
          entity_name: row.proposed_name,
          action: '提交新类型发现',
          actor: row.submitter || '内部成员',
          detail: row.target_website ? `目标网站：${row.target_website}` : row.description.slice(0, 60),
        });
      }
      pushNotice({
        title: '已提交新类型发现',
        account: row.submitter || '内部发现',
        categoryName: row.proposed_name,
        description: '已进入待审核队列',
      });
      return row;
    },
    [mutate, pushNotice, v3Mode],
  );

  const updateDiscovery = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          DiscoverySubmission,
          'status' | 'reviewer' | 'review_note' | 'linked_category_id' | 'risk_provider' | 'interaction_form'
        >
      >,
      actor = '审核员',
    ) => {
      const now = new Date().toISOString();
      mutate((prev) => {
        const target = prev.discoveries.find((d) => d.id === id);
        if (!target) return prev;
        const nextList = prev.discoveries.map((d) =>
          d.id === id ? { ...d, ...patch, updated_at: now } : d,
        );
        const audit: AuditLog = {
          id: crypto.randomUUID(),
          entity_type: 'discovery' as const,
          entity_id: id,
          entity_name: target.proposed_name,
          action: patch.status ? `发现状态变更 → ${patch.status}` : '更新发现记录',
          actor,
          detail: patch.review_note || '',
          created_at: now,
        };
        return {
          ...prev,
          discoveries: nextList,
          audits: [audit, ...prev.audits].slice(0, 200),
        };
      });
      if (v3Mode === 'cloud' && isUuid(id)) {
        void supabase.from('discovery_submissions').update(patch).eq('id', id);
      }
    },
    [mutate, v3Mode],
  );

  const batchUpdateDiscoveries = useCallback(
    (ids: string[], status: DiscoveryStatus, actor = '审核员') => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const now = new Date().toISOString();
      mutate((prev) => ({
        ...prev,
        discoveries: prev.discoveries.map((d) =>
          idSet.has(d.id) ? { ...d, status, reviewer: actor, updated_at: now } : d,
        ),
        audits: [
          {
            id: crypto.randomUUID(),
            entity_type: 'discovery' as const,
            entity_id: ids.join(','),
            entity_name: `${ids.length} 条发现记录`,
            action: `批量审核 → ${status}`,
            actor,
            detail: `批量更新 ${ids.length} 条待审类型`,
            created_at: now,
          },
          ...prev.audits,
        ].slice(0, 200),
      }));
      if (v3Mode === 'cloud') {
        const cloudIds = ids.filter((x) => isUuid(x));
        if (cloudIds.length > 0) {
          void supabase
            .from('discovery_submissions')
            .update({ status, reviewer: actor })
            .in('id', cloudIds);
        }
      }
    },
    [mutate, v3Mode],
  );

  const catalogDiscovery = useCallback(
    async (id: string, actor = '运营/产品'): Promise<{ categoryId?: string; error?: string }> => {
      const item = state.discoveries.find((d) => d.id === id);
      if (!item) return { error: '未找到该发现记录' };

      const name = item.proposed_name.trim();
      const lower = name.toLowerCase();
      let categoryId = categories.find(
        (c) => !c.is_deleted && c.name.trim().toLowerCase() === lower,
      )?.id;

      if (!categoryId) {
        const maxOrder = categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
        const res = await supabase
          .from('categories')
          .insert({
            name,
            sort_order: maxOrder + 1,
            description: item.description,
          })
          .select('id')
          .single();
        if (res.error) return { error: res.error.message };
        categoryId = res.data.id as string;
        await refresh();
      }

      const now = new Date().toISOString();
      mutate((prev) => {
        const prevMeta = prev.taxonomy[categoryId!];
        const nextTaxonomy = {
          ...prev.taxonomy,
          [categoryId!]: {
            category_id: categoryId!,
            en_name: prevMeta?.en_name ?? '',
            risk_provider: item.risk_provider || prevMeta?.risk_provider || '',
            interaction_form: item.interaction_form || prevMeta?.interaction_form || '',
            aliases: prevMeta?.aliases ?? [],
            updated_at: now,
          },
        };
        return {
          ...prev,
          taxonomy: nextTaxonomy,
          discoveries: prev.discoveries.map((d) =>
            d.id === id
              ? {
                  ...d,
                  status: 'cataloged',
                  linked_category_id: categoryId!,
                  reviewer: actor,
                  updated_at: now,
                }
              : d,
          ),
          audits: [
            {
              id: crypto.randomUUID(),
              entity_type: 'discovery' as const,
              entity_id: id,
              entity_name: name,
              action: '审核通过并转入正式类型库',
              actor,
              detail: `已关联类型 ID: ${categoryId!.slice(0, 8)}`,
              created_at: now,
            },
            ...prev.audits,
          ].slice(0, 200),
        };
      });

      if (v3Mode === 'cloud' && isUuid(id)) {
        void supabase
          .from('discovery_submissions')
          .update({
            status: 'cataloged',
            linked_category_id: isUuid(categoryId) ? categoryId : null,
            reviewer: actor,
          })
          .eq('id', id);
      }

      pushNotice({
        title: '新类型已入库',
        account: actor,
        categoryName: name,
        description: '已加入正式验证类型库，全站可直接使用',
      });
      return { categoryId };
    },
    [state.discoveries, categories, refresh, mutate, pushNotice, v3Mode],
  );

  const saveTaxonomyMeta = useCallback(
    (meta: Omit<CategoryTaxonomyMeta, 'updated_at'>, actor = '运营') => {
      const now = new Date().toISOString();
      const catName = categories.find((c) => c.id === meta.category_id)?.name ?? '验证类型';
      mutate((prev) => ({
        ...prev,
        taxonomy: {
          ...prev.taxonomy,
          [meta.category_id]: { ...meta, updated_at: now },
        },
        audits: [
          {
            id: crypto.randomUUID(),
            entity_type: 'category' as const,
            entity_id: meta.category_id,
            entity_name: catName,
            action: '更新类型标准档案与别名',
            actor,
            detail: `别名 ${meta.aliases.length} 个 · 厂商：${meta.risk_provider || '未填'}`,
            created_at: now,
          },
          ...prev.audits,
        ].slice(0, 200),
      }));
      if (v3Mode === 'cloud' && isUuid(meta.category_id)) {
        void (async () => {
          await supabase
            .from('category_aliases')
            .update({ is_deleted: true })
            .eq('category_id', meta.category_id);
          const list = meta.aliases.length > 0 ? meta.aliases : [catName];
          await supabase.from('category_aliases').insert(
            list.map((alias) => ({
              category_id: meta.category_id,
              alias,
              risk_provider: meta.risk_provider,
              interaction_form: meta.interaction_form,
              en_name: meta.en_name,
            })),
          );
        })();
      }
    },
    [categories, mutate, v3Mode],
  );

  const addEvidence = useCallback(
    (input: EvidenceInput): EvidenceRecord => {
      const now = new Date().toISOString();
      const row: EvidenceRecord = {
        ...input,
        id: crypto.randomUUID(),
        created_at: now,
      };
      const vName = vendors.find((v) => v.id === input.vendor_id)?.name ?? '供应商';
      mutate((prev) => ({
        ...prev,
        evidences: [row, ...prev.evidences],
        audits: [
          {
            id: crypto.randomUUID(),
            entity_type: 'evidence' as const,
            entity_id: row.id,
            entity_name: vName,
            action: `登记证据（${input.verdict}）`,
            actor: input.verifier || '调研员',
            detail: input.source_url || input.summary,
            created_at: now,
          },
          ...prev.audits,
        ].slice(0, 200),
      }));
      if (v3Mode === 'cloud') {
        void supabase.from('evidence_records').insert({
          id: row.id,
          vendor_id: isUuid(row.vendor_id) ? row.vendor_id : null,
          category_id: isUuid(row.category_id) ? row.category_id : null,
          source_type: row.source_type,
          source_url: row.source_url,
          verified_at: row.verified_at,
          verifier: row.verifier,
          product_version: row.product_version,
          verdict: row.verdict,
          next_review_date: row.next_review_date,
          summary: row.summary,
        });
      }
      return row;
    },
    [vendors, mutate, v3Mode],
  );

  const deleteEvidence = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        evidences: prev.evidences.filter((e) => e.id !== id),
      }));
      if (v3Mode === 'cloud' && isUuid(id)) {
        void supabase.from('evidence_records').update({ is_deleted: true }).eq('id', id);
      }
    },
    [mutate, v3Mode],
  );

  const upsertRoadmapItem = useCallback(
    (input: RoadmapInput, actor = '产品经理'): RoadmapItem => {
      const now = new Date().toISOString();
      const catName = categories.find((c) => c.id === input.category_id)?.name ?? '验证类型';
      let saved!: RoadmapItem;
      mutate((prev) => {
        const existing = prev.roadmap.find((r) => r.category_id === input.category_id);
        const nextDecisions = [...prev.decisions];
        if (existing) {
          saved = { ...existing, ...input, updated_at: now };
          if (existing.status !== input.status || input.decision_reason !== existing.decision_reason) {
            nextDecisions.unshift({
              id: crypto.randomUUID(),
              roadmap_id: existing.id,
              category_id: input.category_id,
              from_status: existing.status,
              to_status: input.status,
              decision_maker: input.decision_maker || actor,
              reason: input.decision_reason || '更新规划状态',
              created_at: now,
            });
          }
          return {
            ...prev,
            roadmap: prev.roadmap.map((r) => (r.id === existing.id ? saved : r)),
            decisions: nextDecisions.slice(0, 200),
            audits: [
              {
                id: crypto.randomUUID(),
                entity_type: 'roadmap' as const,
                entity_id: existing.id,
                entity_name: catName,
                action: `更新路线图（${input.status}）`,
                actor: input.decision_maker || actor,
                detail: input.decision_reason || input.solution_approach || '',
                created_at: now,
              },
              ...prev.audits,
            ].slice(0, 200),
          };
        }
        saved = {
          ...input,
          id: crypto.randomUUID(),
          created_at: now,
          updated_at: now,
        };
        nextDecisions.unshift({
          id: crypto.randomUUID(),
          roadmap_id: saved.id,
          category_id: input.category_id,
          from_status: 'new',
          to_status: input.status,
          decision_maker: input.decision_maker || actor,
          reason: input.decision_reason || '纳入决策路线图',
          created_at: now,
        });
        return {
          ...prev,
          roadmap: [saved, ...prev.roadmap],
          decisions: nextDecisions.slice(0, 200),
          audits: [
            {
              id: crypto.randomUUID(),
              entity_type: 'roadmap' as const,
              entity_id: saved.id,
              entity_name: catName,
              action: `新建规划项（${input.status}）`,
              actor: input.decision_maker || actor,
              detail: input.decision_reason || '',
              created_at: now,
            },
            ...prev.audits,
          ].slice(0, 200),
        };
      });
      if (v3Mode === 'cloud' && isUuid(input.category_id)) {
        const cloudId = isUuid(saved.id) ? saved.id : crypto.randomUUID();
        void supabase
          .from('roadmap_items')
          .upsert(
            {
              id: cloudId,
              category_id: input.category_id,
              status: input.status,
              priority: input.priority,
              commercial_score: input.commercial_score,
              feasibility_score: input.feasibility_score,
              tech_assessment: input.tech_assessment,
              solution_approach: input.solution_approach,
              owner: input.owner,
              target_version: input.target_version,
              eta_date: input.eta_date,
              launched_version: input.launched_version,
              launched_at: input.launched_at,
              decision_maker: input.decision_maker || actor,
              decision_reason: input.decision_reason,
            },
            { onConflict: 'category_id' },
          );
        void supabase.from('decision_logs').insert({
          roadmap_id: cloudId,
          category_id: input.category_id,
          from_status: 'update',
          to_status: input.status,
          decision_maker: input.decision_maker || actor,
          reason: input.decision_reason || '更新规划状态',
        });
      }
      return saved;
    },
    [categories, mutate, v3Mode],
  );

  const transitionRoadmapStatus = useCallback(
    (
      categoryId: string,
      nextStatus: RoadmapStatus,
      actor: string,
      reason: string,
      extra?: Partial<Pick<RoadmapItem, 'launched_version' | 'launched_at' | 'target_version' | 'owner'>>,
    ) => {
      const existing = state.roadmap.find((r) => r.category_id === categoryId);
      const base: RoadmapInput = existing
        ? {
            category_id: existing.category_id,
            status: nextStatus,
            priority: existing.priority,
            commercial_score: existing.commercial_score,
            feasibility_score: existing.feasibility_score,
            tech_assessment: existing.tech_assessment,
            solution_approach: existing.solution_approach,
            owner: extra?.owner ?? existing.owner,
            target_version: extra?.target_version ?? existing.target_version,
            eta_date: existing.eta_date,
            launched_version: extra?.launched_version ?? existing.launched_version,
            launched_at:
              extra?.launched_at ?? (nextStatus === 'launched' ? todayISO() : existing.launched_at),
            decision_maker: actor || existing.decision_maker,
            decision_reason: reason || existing.decision_reason,
          }
        : {
            category_id: categoryId,
            status: nextStatus,
            priority: 'pending',
            commercial_score: null,
            feasibility_score: null,
            tech_assessment: '',
            solution_approach: '',
            owner: extra?.owner ?? '',
            target_version: extra?.target_version ?? '',
            eta_date: null,
            launched_version: extra?.launched_version ?? '',
            launched_at: nextStatus === 'launched' ? todayISO() : null,
            decision_maker: actor,
            decision_reason: reason,
          };
      upsertRoadmapItem(base, actor);
    },
    [state.roadmap, upsertRoadmapItem],
  );

  const mergeDuplicateRecords = useCallback(
    async (
      primary: RecordRow,
      duplicates: RecordRow[],
      reason: string,
      actor = '运营/产品',
    ): Promise<{ error?: string }> => {
      if (duplicates.length === 0) return { error: '请至少选择一条重复记录进行合并' };
      const dupIds = duplicates.map((d) => d.id);

      // 合并补充信息到主记录备注，完整保留原记录上下文
      const mergedSummaryLines = duplicates.map(
        (d) =>
          `[${d.record_date} ${d.customer_account || '无账号'}${d.website ? ` @${d.website}` : ''}] ${d.description || d.remark || '重复提交'}`,
      );
      const mergedNote = `[已合并 ${duplicates.length} 条重复需求 · ${todayISO()}${reason ? ` · ${reason}` : ''}]\n${mergedSummaryLines.join('\n')}`;
      const nextRemark = primary.remark ? `${primary.remark}\n${mergedNote}` : mergedNote;
      const nextWebsite = primary.website || duplicates.find((d) => d.website)?.website || '';
      const nextScenario = primary.scenario || duplicates.find((d) => d.scenario)?.scenario || '';

      const updRes = await supabase
        .from('records')
        .update({
          remark: nextRemark,
          website: nextWebsite,
          scenario: nextScenario,
        })
        .eq('id', primary.id);
      if (updRes.error) return { error: `更新主记录失败：${updRes.error.message}` };

      const delRes = await supabase.from('records').delete().in('id', dupIds);
      if (delRes.error) return { error: `清理重复项失败：${delRes.error.message}` };

      const now = new Date().toISOString();
      const catName = categories.find((c) => c.id === primary.category_id)?.name ?? '需求记录';
      const archive: MergedRecordArchive = {
        id: crypto.randomUUID(),
        primary_record_id: primary.id,
        category_id: primary.category_id,
        merged_at: now,
        merged_by: actor,
        reason,
        original_records: duplicates,
      };
      mutate((prev) => ({
        ...prev,
        mergedArchives: [archive, ...prev.mergedArchives].slice(0, 100),
        audits: [
          {
            id: crypto.randomUUID(),
            entity_type: 'record' as const,
            entity_id: primary.id,
            entity_name: `${primary.customer_account || '无账号'} · ${catName}`,
            action: `合并 ${duplicates.length} 条重复需求`,
            actor,
            detail: reason || '已归档原始记录至合并历史',
            created_at: now,
          },
          ...prev.audits,
        ].slice(0, 200),
      }));

      await refresh();
      pushNotice({
        title: '重复需求已合并',
        account: primary.customer_account || '无账号客户',
        categoryName: catName,
        description: `已将 ${duplicates.length} 条重复记录并入主记录并保留原始快照`,
      });
      return {};
    },
    [categories, mutate, pushNotice, refresh],
  );

  const pendingDiscoveryCount = useMemo(
    () => state.discoveries.filter((d) => d.status === 'pending').length,
    [state.discoveries],
  );

  const value = useMemo<V3ContextValue>(
    () => ({
      v3Mode,
      role,
      setRole,
      permissions,
      discoveries: state.discoveries,
      taxonomy: state.taxonomy,
      evidences: state.evidences,
      roadmap: state.roadmap,
      decisions: state.decisions,
      audits: state.audits,
      mergedArchives: state.mergedArchives,
      pendingDiscoveryCount,
      findSimilarCategories,
      addDiscovery,
      updateDiscovery,
      batchUpdateDiscoveries,
      catalogDiscovery,
      saveTaxonomyMeta,
      addEvidence,
      deleteEvidence,
      upsertRoadmapItem,
      transitionRoadmapStatus,
      mergeDuplicateRecords,
      appendAuditLog,
    }),
    [
      v3Mode,
      role,
      setRole,
      permissions,
      state,
      pendingDiscoveryCount,
      findSimilarCategories,
      addDiscovery,
      updateDiscovery,
      batchUpdateDiscoveries,
      catalogDiscovery,
      saveTaxonomyMeta,
      addEvidence,
      deleteEvidence,
      upsertRoadmapItem,
      transitionRoadmapStatus,
      mergeDuplicateRecords,
      appendAuditLog,
    ],
  );

  return <V3Context.Provider value={value}>{children}</V3Context.Provider>;
}

export function useV3(): V3ContextValue {
  const ctx = useContext(V3Context);
  if (!ctx) throw new Error('useV3 must be used inside V3Provider');
  return ctx;
}
