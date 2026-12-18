// ============================================================
// Captcha Intelligence 3.0 扩展领域类型定义
// ============================================================

export type DiscoverySource =
  | 'support_feedback'
  | 'sales_feedback'
  | 'tech_discovery'
  | 'site_test'
  | 'vendor_docs'
  | 'public_intel'
  | 'internal_research';

export type DiscoveryStatus =
  | 'pending'
  | 'confirmed'
  | 'classified'
  | 'cataloged'
  | 'duplicate'
  | 'unidentified'
  | 'unconfirmed'
  | 'not_captcha'
  | 'archived';

export interface DiscoverySubmission {
  id: string;
  proposed_name: string;
  source: DiscoverySource;
  target_website: string;
  risk_provider: string;
  interaction_form: string;
  description: string;
  screenshot_path: string | null;
  submitter: string;
  customer_account: string;
  reference_url: string;
  status: DiscoveryStatus;
  linked_category_id: string | null;
  reviewer: string;
  review_note: string;
  created_at: string;
  updated_at: string;
}

export type DiscoveryInput = Omit<
  DiscoverySubmission,
  'id' | 'status' | 'linked_category_id' | 'reviewer' | 'review_note' | 'created_at' | 'updated_at'
>;

export interface CategoryTaxonomyMeta {
  category_id: string;
  en_name: string;
  risk_provider: string;
  interaction_form: string;
  aliases: string[];
  updated_at: string;
}

export type EvidenceSourceType =
  | 'official_docs'
  | 'official_support'
  | 'internal_test'
  | 'third_party';

export type EvidenceVerdict =
  | 'official_supported'
  | 'official_partial'
  | 'internal_passed'
  | 'internal_failed'
  | 'unverified'
  | 'undisclosed';

export interface EvidenceRecord {
  id: string;
  vendor_id: string;
  category_id: string | null;
  source_type: EvidenceSourceType;
  source_url: string;
  verified_at: string; // YYYY-MM-DD
  verifier: string;
  product_version: string;
  verdict: EvidenceVerdict;
  next_review_date: string | null;
  summary: string;
  created_at: string;
}

export type EvidenceInput = Omit<EvidenceRecord, 'id' | 'created_at'>;

export type RoadmapStatus =
  | 'evaluating'
  | 'tech_verify'
  | 'decided'
  | 'scheduled'
  | 'in_progress'
  | 'launched'
  | 'deferred'
  | 'wont_do'
  | 'cancelled';

export type RoadmapPriority = 'p0' | 'p1' | 'p2' | 'pending';

export interface RoadmapItem {
  id: string;
  category_id: string;
  status: RoadmapStatus;
  priority: RoadmapPriority;
  commercial_score: number | null; // 0-100, null = 待评估
  feasibility_score: number | null; // 0-100, null = 待评估
  tech_assessment: string;
  solution_approach: string;
  owner: string;
  target_version: string;
  eta_date: string | null;
  launched_version: string;
  launched_at: string | null;
  decision_maker: string;
  decision_reason: string;
  created_at: string;
  updated_at: string;
}

export type RoadmapInput = Omit<RoadmapItem, 'id' | 'created_at' | 'updated_at'>;

export interface DecisionLog {
  id: string;
  roadmap_id: string;
  category_id: string;
  from_status: string;
  to_status: string;
  decision_maker: string;
  reason: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  entity_type: 'discovery' | 'category' | 'evidence' | 'roadmap' | 'vendor' | 'record';
  entity_id: string;
  entity_name: string;
  action: string;
  actor: string;
  detail: string;
  created_at: string;
}

// ---------- 标签与统一样式（中性专业配色）----------

export const DISCOVERY_SOURCE_LABEL: Record<DiscoverySource, string> = {
  support_feedback: '客服反馈',
  sales_feedback: '商务反馈',
  tech_discovery: '技术人员发现',
  site_test: '客户网站测试',
  vendor_docs: '供应商文档',
  public_intel: '行业公开信息',
  internal_research: '内部研究',
};

export const DISCOVERY_STATUS_LABEL: Record<DiscoveryStatus, string> = {
  pending: '待审核',
  confirmed: '已确认',
  classified: '已归类',
  cataloged: '已入库',
  duplicate: '重复类型',
  unidentified: '暂无法识别',
  unconfirmed: '无法确认',
  not_captcha: '不属于验证码',
  archived: '已归档',
};

export const DISCOVERY_STATUS_STYLE: Record<DiscoveryStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  confirmed: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  classified: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  cataloged: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  duplicate: 'bg-slate-100 text-slate-600 ring-slate-400/20',
  unidentified: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  unconfirmed: 'bg-slate-100 text-slate-600 ring-slate-400/20',
  not_captcha: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  archived: 'bg-slate-100 text-slate-400 ring-slate-300/30',
};

export const EVIDENCE_SOURCE_LABEL: Record<EvidenceSourceType, string> = {
  official_docs: '官方文档',
  official_support: '官方客服',
  internal_test: '内部实测',
  third_party: '第三方资料',
};

export const EVIDENCE_VERDICT_LABEL: Record<EvidenceVerdict, string> = {
  official_supported: '官方明确支持',
  official_partial: '官方部分支持',
  internal_passed: '内部实测通过',
  internal_failed: '内部实测失败',
  unverified: '未验证',
  undisclosed: '官方未公开',
};

export const EVIDENCE_VERDICT_STYLE: Record<EvidenceVerdict, string> = {
  official_supported: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  official_partial: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  internal_passed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  internal_failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  unverified: 'bg-slate-100 text-slate-600 ring-slate-400/20',
  undisclosed: 'bg-slate-100 text-slate-500 ring-slate-300/40',
};

export const ROADMAP_STATUS_LABEL: Record<RoadmapStatus, string> = {
  evaluating: '待评估',
  tech_verify: '技术验证',
  decided: '已决策',
  scheduled: '开发排期',
  in_progress: '开发中',
  launched: '已上线',
  deferred: '暂缓',
  wont_do: '不计划支持',
  cancelled: '取消',
};

export const ROADMAP_STATUS_STYLE: Record<RoadmapStatus, string> = {
  evaluating: 'bg-slate-100 text-slate-700 ring-slate-400/20',
  tech_verify: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  decided: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  scheduled: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  in_progress: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  launched: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  deferred: 'bg-slate-100 text-slate-500 ring-slate-400/20',
  wont_do: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  cancelled: 'bg-slate-100 text-slate-400 ring-slate-300/30',
};

export const ROADMAP_ACTIVE_FLOW: RoadmapStatus[] = [
  'evaluating',
  'tech_verify',
  'decided',
  'scheduled',
  'in_progress',
  'launched',
];

export const ROADMAP_CLOSED_FLOW: RoadmapStatus[] = ['deferred', 'wont_do', 'cancelled'];

export const INTERACTION_FORMS = [
  '滑块拼图',
  '图标点选',
  '文字点选',
  '图像九宫格',
  '3D/空间推理',
  '拖拽/旋转',
  '轨迹绘制',
  '长按人机',
  '二维码验证',
  '手势/生物验证',
  '无感/WAF令牌',
  '其他',
] as const;

export const KNOWN_RISK_PROVIDERS = [
  'Google (reCAPTCHA)',
  'Cloudflare',
  'GeeTest 极验',
  '网易易盾',
  '腾讯防水墙',
  'DataDome',
  'HUMAN (PerimeterX)',
  'Arkose Labs (FunCaptcha)',
  'Imperva (Incapsula/Distil)',
  'Akamai',
  'Kasada',
  'AWS WAF',
  'hCaptcha',
  '数美',
  '顶象',
  '阿里云',
  '未知/通用',
] as const;
