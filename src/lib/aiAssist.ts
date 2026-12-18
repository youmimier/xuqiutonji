import type { Category, CurrencyCode, RecordRow } from './types';
import type { CategoryTaxonomyMeta } from './v3Types';
import {
  formatPrice,
  type CategorySupplyInsight,
  type ExecutiveRecommendation,
  type VendorInsight,
} from './intelligence';

export interface CandidateHint {
  category: Category;
  confidence: '高' | '中';
  matchedSignals: string[];
  detectedProvider?: string;
  /** 严格按 3.0 PRD 4.6：AI 辅助建议必须标记待人工确认 */
  statusLabel: 'AI 辅助建议 · 待人工确认';
}

interface TechnicalRule {
  signals: string[];
  provider: string;
  targetCategoryKeywords: string[];
}

/** 技术指纹/字段/关键词特征规则库（透明可解释，绝不凭空臆断厂商成功率） */
const TECHNICAL_RULES: TechnicalRule[] = [
  {
    signals: ['x-d-token', 'reese84', 'incap_ses', 'visid_incap', 'imperva', 'incapsula', 'distil'],
    provider: 'Imperva (Incapsula/Distil)',
    targetCategoryKeywords: ['imperva', '反爬', 'waf'],
  },
  {
    signals: ['_px3', '_px2', '_pxhd', '_pxvid', 'perimeterx', 'humansecurity', 'holdcaptcha', '长按', '按住'],
    provider: 'HUMAN (PerimeterX)',
    targetCategoryKeywords: ['长按', 'perimeterx', 'human'],
  },
  {
    signals: ['cf_clearance', 'turnstile', 'cloudflare', 'chl_opt'],
    provider: 'Cloudflare',
    targetCategoryKeywords: ['turnstile', '反爬', 'waf'],
  },
  {
    signals: ['datadome', 'dd_cookie', 'geo.captcha-delivery'],
    provider: 'DataDome',
    targetCategoryKeywords: ['datadome', '滑块'],
  },
  {
    signals: ['geetest', '极验', 'lot_number', 'captcha_output', 'seccode', 'gt='],
    provider: 'GeeTest 极验',
    targetCategoryKeywords: ['geetest', '极验', '滑块', '图标'],
  },
  {
    signals: ['yidun', '易盾', 'nec_', 'necaptcha', 'dun.163'],
    provider: '网易易盾',
    targetCategoryKeywords: ['易盾', '滑块', '文字', '图标'],
  },
  {
    signals: ['tendi', 'tcaptcha', '腾讯防水墙', '防水墙', 'captcha.qq'],
    provider: '腾讯防水墙',
    targetCategoryKeywords: ['腾讯', '滑块'],
  },
  {
    signals: ['funcaptcha', 'arkose', 'arkoselabs', '3d', '空间推理', '旋转动物'],
    provider: 'Arkose Labs (FunCaptcha)',
    targetCategoryKeywords: ['arkose', '3d', '混合'],
  },
  {
    signals: ['g-recaptcha', 'recaptcha', '谷歌', '手势'],
    provider: 'Google (reCAPTCHA)',
    targetCategoryKeywords: ['谷歌', '手势', 'recaptcha'],
  },
  {
    signals: ['hcaptcha'],
    provider: 'hCaptcha',
    targetCategoryKeywords: ['hcaptcha'],
  },
  {
    signals: ['akamai', '_abck', 'bm_sz', 'sensor_data'],
    provider: 'Akamai',
    targetCategoryKeywords: ['akamai', '反爬', 'waf'],
  },
  {
    signals: ['kasada', 'x-kpsdk'],
    provider: 'Kasada',
    targetCategoryKeywords: ['kasada', '反爬', 'waf'],
  },
  {
    signals: ['aws-waf', 'awswaf', 'aws waf'],
    provider: 'AWS WAF',
    targetCategoryKeywords: ['aws waf', '反爬', 'waf'],
  },
  {
    signals: ['二维码', '扫码', 'qrcode', 'qr '],
    provider: '扫码/QR 验证',
    targetCategoryKeywords: ['二维码'],
  },
  {
    signals: ['轨迹', '一笔画', 'drawaround', '路径绘制'],
    provider: '轨迹类验证',
    targetCategoryKeywords: ['轨迹'],
  },
  {
    signals: ['文字点选', '汉字点选', '语序点选'],
    provider: '中文文字点选',
    targetCategoryKeywords: ['文字'],
  },
  {
    signals: ['图标点选', '图形点选', '按顺序点击图标'],
    provider: '图标点选验证',
    targetCategoryKeywords: ['图标'],
  },
  {
    signals: ['拼图', 'capy', '六宫格'],
    provider: '拼图类验证',
    targetCategoryKeywords: ['拼图'],
  },
  {
    signals: ['拖拽', '拖动'],
    provider: '拖拽类图文',
    targetCategoryKeywords: ['拖拽'],
  },
  {
    signals: ['滑块', '缺口', 'slider'],
    provider: '滑块类图像',
    targetCategoryKeywords: ['滑块'],
  },
];

/**
 * 根据需求描述、目标网站或暂定名称提取特征并推荐候选验证类型（严格标记待人工确认）
 */
export function suggestCandidateCategories(
  text: string,
  categories: Category[],
  taxonomy: Record<string, CategoryTaxonomyMeta>,
): CandidateHint[] {
  const normalized = text.trim().toLowerCase();
  if (normalized.length < 2) return [];

  const active = categories.filter((c) => !c.is_deleted);
  const scored = new Map<
    string,
    { category: Category; score: number; signals: Set<string>; provider?: string }
  >();

  const bump = (cat: Category, pts: number, signal: string, provider?: string) => {
    const cur = scored.get(cat.id) ?? {
      category: cat,
      score: 0,
      signals: new Set<string>(),
      provider,
    };
    cur.score += pts;
    cur.signals.add(signal);
    if (provider && !cur.provider) cur.provider = provider;
    scored.set(cat.id, cur);
  };

  // 1. 直接匹配库内名称、英文名与别名
  for (const cat of active) {
    const nameLower = cat.name.toLowerCase();
    if (normalized.includes(nameLower)) {
      bump(cat, 5, `命中类型名「${cat.name}」`);
    }
    const meta = taxonomy[cat.id];
    if (meta) {
      if (meta.en_name && normalized.includes(meta.en_name.toLowerCase())) {
        bump(cat, 4, `命中英文名「${meta.en_name}」`, meta.risk_provider);
      }
      for (const alias of meta.aliases) {
        if (alias.length >= 2 && normalized.includes(alias.toLowerCase())) {
          bump(cat, 4, `命中别名「${alias}」`, meta.risk_provider);
        }
      }
    }
  }

  // 2. 技术特征/请求头/Cookie 关键词匹配
  for (const rule of TECHNICAL_RULES) {
    const hitSignals = rule.signals.filter((s) => normalized.includes(s));
    if (hitSignals.length === 0) continue;
    for (const cat of active) {
      const catLower = cat.name.toLowerCase();
      if (rule.targetCategoryKeywords.some((k) => catLower.includes(k))) {
        bump(cat, 3 + hitSignals.length, `特征：${hitSignals.join('/')}`, rule.provider);
      }
    }
  }

  return [...scored.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => ({
      category: x.category,
      confidence: x.score >= 5 ? '高' : '中',
      matchedSignals: [...x.signals].slice(0, 3),
      detectedProvider: x.provider,
      statusLabel: 'AI 辅助建议 · 待人工确认',
    }));
}

/** 相似需求查重：同一客户+同类型，或同一目标网站+同类型 */
export function findSimilarRecords(
  candidate: { customer_account: string; website: string; category_id: string },
  records: RecordRow[],
  excludeId?: string,
): Array<{ record: RecordRow; reason: string }> {
  const acct = candidate.customer_account.trim().toLowerCase();
  const site = candidate.website.trim().toLowerCase();
  const catId = candidate.category_id;
  if (!catId && !site) return [];

  const hits: Array<{ record: RecordRow; reason: string }> = [];
  for (const r of records) {
    if (excludeId && r.id === excludeId) continue;
    const sameCat = Boolean(catId && r.category_id === catId);
    const rAcct = (r.customer_account || '').trim().toLowerCase();
    const rSite = (r.website || '').trim().toLowerCase();

    if (acct && rAcct === acct && sameCat) {
      hits.push({ record: r, reason: '同客户 + 同验证类型' });
    } else if (site && rSite && (rSite.includes(site) || site.includes(rSite)) && sameCat) {
      hits.push({ record: r, reason: '同目标网站 + 同验证类型' });
    } else if (site && rSite && rSite === site) {
      hits.push({ record: r, reason: '同目标网站' });
    }
    if (hits.length >= 5) break;
  }
  return hits;
}

/** 一键生成管理层汇报 Markdown 草稿（严格标注 AI 辅助草稿·待人工确认，不虚构任何未公开指标） */
export function buildExecutiveMarkdownReport(params: {
  auditDate: string;
  rangeLabel: string;
  monthlyK: number;
  displayCurrency: CurrencyCode;
  uniqueCustomers: number;
  testedCoveragePct: number;
  exec: ExecutiveRecommendation;
  demandedCategories: CategorySupplyInsight[];
  topVendors: VendorInsight[];
}): string {
  const {
    auditDate,
    rangeLabel,
    monthlyK,
    displayCurrency,
    uniqueCustomers,
    testedCoveragePct,
    exec,
    demandedCategories,
    topVendors,
  } = params;

  const lines: string[] = [
    `# 验证码需求与供应链选型分析简报（AI 辅助草稿 · 待人工确认）`,
    ``,
    `- **统计范围**：${rangeLabel} | **文档核查日期**：${auditDate} | **生成日期**：${new Date().toISOString().slice(0, 10)}`,
    `- **需求概览**：累计需求记录 **${exec.totalDemands} 条**（去重独立客户 **${uniqueCustomers} 位**，涉及 **${exec.activeCategoryCount} 类**有需求验证码）`,
    `- **覆盖率双口径**：官方文档确认覆盖率 **${exec.confirmedSolvablePct}%**（${exec.confirmedCategoryCount}/${exec.activeCategoryCount} 类）；内部实测覆盖率 **${testedCoveragePct}%**（未实测项均未估算）`,
    `- **组合官方底价测算**：按真实需求权重加权约 **${formatPrice(exec.optimalComboEffectivePer1k, displayCurrency)}/千次**（较市场均价省 ${exec.savingsPctVsAvg}%，测算规模 ${(monthlyK / 10).toFixed(0)} 万次/月，不含未公开重试损耗）`,
    ``,
    `## 一、高频需求与分品类上游方案（按需求量降序）`,
    ``,
    `| 验证码类型 | 需求数 | 明确支持平台数 | 最低官方千次价 | 推荐首选 |`,
    `| --- | ---: | ---: | ---: | --- |`,
  ];

  for (const item of demandedCategories.slice(0, 12)) {
    const confirmed = item.usableCapabilities.filter(
      (u) => u.capability.support_level === 'strong' || u.capability.support_level === 'supported',
    );
    const top1 = confirmed[0] ?? item.usableCapabilities[0];
    lines.push(
      `| ${item.category.name} | ${item.totalDemands} | ${confirmed.length} 家 | ${formatPrice(item.lowestPrice, displayCurrency)} | ${top1 ? top1.vendor.name : '暂无上游'} |`,
    );
  }

  lines.push(
    ``,
    `## 二、重点候选供应商摘要（Top 6）`,
    ``,
    `| 平台 | 定位 | 综合分 | 覆盖需求 | 官方均价 | 核验结论 |`,
    `| --- | --- | ---: | ---: | ---: | --- |`,
  );

  for (const v of topVendors.slice(0, 6)) {
    lines.push(
      `| ${v.vendor.name} | ${v.vendor.batch || '—'} | ${v.score.total}/100 | ${v.totalDemandCoveragePct}% | ${formatPrice(v.avgConvertedPrice, displayCurrency)} | ${v.vendor.summary.replace(/\|/g, '/')} |`,
    );
  }

  lines.push(
    ``,
    `## 三、关键提醒（待人工复核与内部压测）`,
    `- 以上报价来自官方文档与实时接口核验，绝大多数平台未公开真实成功率与 P95，正式引入前须对首选平台执行小流量实测验证。`,
    `- 本报告由系统规则引擎自动汇总生成，**对外或向上汇报前请由负责人人工确认**。`,
  );

  return lines.join('\n');
}
