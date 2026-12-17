export type ResultType = 'supported' | 'unsupported' | 'pending';

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  is_deleted: boolean;
  // ---- 验证类型数据库字段（需求雷达）----
  category: string; // 类型分类：风控验证 / 行为验证 / 图像验证 / 短信验证 / 其他
  support_status: SupportStatus;
  priority: Priority;
  tech_status: TechStatus;
  product_status: ProductStatus;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface RecordRow {
  id: string;
  record_date: string; // YYYY-MM-DD
  customer_account: string;
  category_id: string;
  description: string;
  screenshot_path: string | null;
  result: ResultType;
  remark: string;
  // ---- 需求提交补充字段 ----
  website: string;
  scenario: string;
  contact: string;
  submitter_id: string;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
  updated_at: string;
}

export type RecordInput = Omit<
  RecordRow,
  'id' | 'created_by' | 'created_by_email' | 'created_at' | 'updated_at'
>;

export const RESULT_LABEL: Record<ResultType, string> = {
  supported: '支持',
  unsupported: '不支持',
  pending: '待处理',
};

export const RESULT_STYLE: Record<ResultType, string> = {
  supported: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  unsupported: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
};

export type TimeRange = 'today' | '7d' | '30d' | 'all';

export const RANGE_LABEL: Record<TimeRange, string> = {
  today: '今日',
  '7d': '最近7天',
  '30d': '最近30天',
  all: '全部时间',
};

// ============================================================
// 验证码供应链情报中心（CAPTCHA Intelligence Hub）类型定义
// ============================================================

export type VendorRegion = 'domestic' | 'overseas' | 'global';

export type VendorStatus =
  | 'researching'
  | 'testing'
  | 'recommended'
  | 'integrated'
  | 'backup'
  | 'rejected';

export type SupportLevel = 'strong' | 'supported' | 'beta' | 'unsupported';

export type CurrencyCode = 'USD' | 'CNY';

export type StabilityStatus = 'stable' | 'fluctuating' | 'degraded' | 'outage';

export interface Vendor {
  id: string;
  name: string;
  website: string;
  docs_url: string;
  region: VendorRegion;
  payment_methods: string;
  status: VendorStatus;
  stability_score: number;
  speed_score: number;
  api_score: number;
  support_score: number;
  cost_score: number;
  contact_info: string;
  pros: string;
  cons: string;
  summary: string;
  /** 核验扩展字段（本地/前端富元数据展示，不影响数据库表结构） */
  batch?: string;
  price_url?: string;
  min_topup?: string;
  free_trial?: string;
  discount_policy?: string;
  cn_direct?: string;
  concurrency?: string;
  billing_refund?: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export type VendorInput = Omit<Vendor, 'id' | 'is_archived' | 'created_at' | 'updated_at'>;

export interface VendorCapability {
  id: string;
  vendor_id: string;
  category_id: string;
  support_level: SupportLevel;
  price_per_1k: number | null;
  currency: CurrencyCode;
  success_rate: number | null;
  avg_latency_sec: number | null;
  pricing_note: string;
  last_verified_at: string | null;
  note: string;
  /** 核验扩展字段（逐项证据与口径标注） */
  task_type?: string;
  target_vendors?: string;
  return_format?: string;
  proxy_requirement?: string;
  perf_note?: string;
  evidence_source?: string;
  metric_source?: 'tested' | 'official' | 'undisclosed';
  created_at: string;
  updated_at: string;
}

export type VendorCapabilityInput = Omit<
  VendorCapability,
  'id' | 'created_at' | 'updated_at'
>;

export interface VendorTest {
  id: string;
  vendor_id: string;
  category_id: string | null;
  test_date: string; // YYYY-MM-DD
  sample_size: number | null;
  success_rate: number | null;
  avg_latency_sec: number | null;
  stability_status: StabilityStatus;
  tester: string;
  summary: string;
  created_at: string;
  updated_at: string;
}

export type VendorTestInput = Omit<VendorTest, 'id' | 'created_at' | 'updated_at'>;

export const REGION_LABEL: Record<VendorRegion, string> = {
  domestic: '国内节点',
  overseas: '海外平台',
  global: '全球多节点',
};

export const VENDOR_STATUS_LABEL: Record<VendorStatus, string> = {
  integrated: '已接入',
  recommended: '推荐引入',
  testing: '测试评估中',
  researching: '调研中',
  backup: '备选池',
  rejected: '暂不引入',
};

export const VENDOR_STATUS_STYLE: Record<VendorStatus, string> = {
  integrated: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  recommended: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  testing: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  researching: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  backup: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export const SUPPORT_LEVEL_LABEL: Record<SupportLevel, string> = {
  strong: '主力高稳',
  supported: '支持',
  beta: '测试/波动',
  unsupported: '不支持',
};

export const SUPPORT_LEVEL_STYLE: Record<SupportLevel, string> = {
  strong: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  supported: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  beta: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  unsupported: 'bg-slate-100 text-slate-500 ring-slate-400/20',
};

export const STABILITY_STATUS_LABEL: Record<StabilityStatus, string> = {
  stable: '运行稳定',
  fluctuating: '偶发波动',
  degraded: '性能降级',
  outage: '不可用/故障',
};

export const STABILITY_STATUS_STYLE: Record<StabilityStatus, string> = {
  stable: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  fluctuating: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  degraded: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  outage: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  USD: '$',
  CNY: '¥',
};

// ============================================================
// 需求雷达（Captcha Radar）：验证类型数据库字段
// ============================================================

export type SupportStatus = 'supported' | 'evaluating' | 'unsupported';
export type Priority = 'high' | 'medium' | 'low' | 'pending';
export type TechStatus = 'not_evaluated' | 'evaluating' | 'feasible' | 'infeasible';
export type ProductStatus = 'unplanned' | 'planned' | 'developing' | 'launched';

export const TYPE_CATEGORIES = ['风控验证', '行为验证', '图像验证', '短信验证', '其他'];
export const SCENARIOS = ['登录', '注册', '支付', '数据采集', '其他'];

export const SUPPORT_STATUS_LABEL: Record<SupportStatus, string> = {
  supported: '已支持',
  evaluating: '评估中',
  unsupported: '暂不支持',
};

export const SUPPORT_STATUS_STYLE: Record<SupportStatus, string> = {
  supported: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  evaluating: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  unsupported: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: '高',
  medium: '中',
  low: '低',
  pending: '待评估',
};

export const TECH_STATUS_LABEL: Record<TechStatus, string> = {
  not_evaluated: '未评估',
  evaluating: '评估中',
  feasible: '可行',
  infeasible: '不可行',
};

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  unplanned: '待规划',
  planned: '已规划',
  developing: '开发中',
  launched: '已上线',
};

export const PRODUCT_STEPS: ProductStatus[] = ['unplanned', 'planned', 'developing', 'launched'];

export interface TypeVote {
  id: string;
  category_id: string;
  voter_id: string;
  created_at: string;
}
