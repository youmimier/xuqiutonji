import {
  CURRENCY_SYMBOL,
  type Category,
  type CurrencyCode,
  type RecordRow,
  type StabilityStatus,
  type SupportLevel,
  type Vendor,
  type VendorCapability,
  type VendorTest,
} from './types';

export const DEFAULT_USD_CNY_RATE = 7.25;
const FX_STORAGE_KEY = 'captcha-hub:usd-cny-rate';
const CURRENCY_STORAGE_KEY = 'captcha-hub:display-currency';

export function loadExchangeRate(): number {
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n) && n > 0.1 && n < 100) return n;
  } catch {
    // ignore
  }
  return DEFAULT_USD_CNY_RATE;
}

export function saveExchangeRate(rate: number) {
  try {
    localStorage.setItem(FX_STORAGE_KEY, String(rate));
  } catch {
    // ignore
  }
}

export function loadDisplayCurrency(): CurrencyCode {
  try {
    const raw = localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (raw === 'USD' || raw === 'CNY') return raw;
  } catch {
    // ignore
  }
  return 'CNY';
}

export function saveDisplayCurrency(currency: CurrencyCode) {
  try {
    localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    // ignore
  }
}

/** 将 PostgreSQL numeric 字段安全转换为 number | null */
export function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function convertPrice(
  price: number | null,
  from: CurrencyCode,
  to: CurrencyCode,
  usdToCny: number,
): number | null {
  if (price === null || !Number.isFinite(price)) return null;
  if (from === to) return price;
  return from === 'USD' ? price * usdToCny : price / usdToCny;
}

export function formatPrice(price: number | null, currency: CurrencyCode): string {
  if (price === null || !Number.isFinite(price)) return '待核价';
  const sym = CURRENCY_SYMBOL[currency];
  if (price >= 100) return `${sym}${price.toFixed(1)}`;
  if (price >= 10) return `${sym}${price.toFixed(2)}`;
  return `${sym}${price.toFixed(2)}`;
}

export function isCapabilityUsable(level: SupportLevel): boolean {
  return level === 'strong' || level === 'supported' || level === 'beta';
}

export type CategorySupplyState =
  | 'integrated'
  | 'recommended'
  | 'candidate'
  | 'gap'
  | 'no_demand';

export const CATEGORY_SUPPLY_LABEL: Record<CategorySupplyState, string> = {
  integrated: '已有接入',
  recommended: '有推荐可引入',
  candidate: '有候选待评估',
  gap: '供应空白 · 急需寻源',
  no_demand: '暂无需求',
};

export const CATEGORY_SUPPLY_STYLE: Record<CategorySupplyState, string> = {
  integrated: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  recommended: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  candidate: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  gap: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  no_demand: 'bg-slate-100 text-slate-500 ring-slate-400/20',
};

export interface CapabilityWithVendor {
  capability: VendorCapability;
  vendor: Vendor;
  convertedPrice: number | null;
}

export interface CategorySupplyInsight {
  category: Category;
  totalDemands: number;
  recent30dDemands: number;
  unmetDemands: number; // unsupported + pending
  unsupportedDemands: number;
  pendingDemands: number;
  supportedDemands: number;
  usableCapabilities: CapabilityWithVendor[];
  integratedCount: number;
  recommendedCount: number;
  lowestPrice: number | null;
  lowestPriceVendor: Vendor | null;
  bestSuccessRate: number | null;
  fastestLatency: number | null;
  topChoice: CapabilityWithVendor | null;
  supplyState: CategorySupplyState;
  /** 寻源紧迫度：未满足需求越多且上游越薄弱，分值越高 */
  urgencyScore: number;
}

export interface VendorScoreBreakdown {
  demandFit: number; // 0-40
  stability: number; // 0-25
  costValue: number; // 0-20
  developerExp: number; // 0-15
  total: number; // 0-100
}

export interface VendorInsight {
  vendor: Vendor;
  capabilities: VendorCapability[];
  usableCapabilities: VendorCapability[];
  strongCount: number;
  coveredCategoryIds: Set<string>;
  coveredTotalDemands: number;
  coveredUnmetDemands: number;
  totalDemandCoveragePct: number;
  unmetDemandCoveragePct: number;
  avgRating: number; // 1.0 - 5.0
  avgSuccessRate: number | null;
  avgLatencySec: number | null;
  avgConvertedPrice: number | null;
  testCount: number;
  latestTest: VendorTest | null;
  latestStability: StabilityStatus | null;
  score: VendorScoreBreakdown;
  tags: string[];
  actionHint: string;
}

function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000 - days * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

function rankCapabilityChoice(a: CapabilityWithVendor, b: CapabilityWithVendor): number {
  const statusWeight = (s: Vendor['status']) => {
    switch (s) {
      case 'integrated':
        return 5;
      case 'recommended':
        return 4;
      case 'testing':
        return 3;
      case 'researching':
        return 2;
      case 'backup':
        return 1;
      case 'rejected':
        return 0;
    }
  };
  const levelWeight = (l: SupportLevel) => {
    switch (l) {
      case 'strong':
        return 3;
      case 'supported':
        return 2;
      case 'beta':
        return 1;
      case 'unsupported':
        return 0;
    }
  };

  const scoreOf = (x: CapabilityWithVendor) => {
    const rate = toNum(x.capability.success_rate) ?? x.vendor.stability_score * 18;
    const priceBonus = x.convertedPrice !== null ? Math.max(0, 15 - x.convertedPrice) : 0;
    return (
      levelWeight(x.capability.support_level) * 20 +
      statusWeight(x.vendor.status) * 6 +
      rate * 0.4 +
      x.vendor.stability_score * 4 +
      priceBonus * 0.5
    );
  };
  return scoreOf(b) - scoreOf(a);
}

export function buildCategoryInsights(
  categories: Category[],
  records: RecordRow[],
  vendors: Vendor[],
  capabilities: VendorCapability[],
  displayCurrency: CurrencyCode,
  usdToCny: number,
): CategorySupplyInsight[] {
  const cutoff30d = isoDaysAgo(29);
  const activeVendorMap = new Map<string, Vendor>();
  for (const v of vendors) {
    if (!v.is_archived && v.status !== 'rejected') activeVendorMap.set(v.id, v);
  }

  const demandsByCat = new Map<
    string,
    { total: number; recent: number; unsupported: number; pending: number; supported: number }
  >();
  for (const r of records) {
    let bucket = demandsByCat.get(r.category_id);
    if (!bucket) {
      bucket = { total: 0, recent: 0, unsupported: 0, pending: 0, supported: 0 };
      demandsByCat.set(r.category_id, bucket);
    }
    bucket.total += 1;
    if (r.record_date >= cutoff30d) bucket.recent += 1;
    if (r.result === 'unsupported') bucket.unsupported += 1;
    else if (r.result === 'pending') bucket.pending += 1;
    else bucket.supported += 1;
  }

  const capsByCat = new Map<string, CapabilityWithVendor[]>();
  for (const cap of capabilities) {
    if (!isCapabilityUsable(cap.support_level)) continue;
    const vendor = activeVendorMap.get(cap.vendor_id);
    if (!vendor) continue;
    const convertedPrice = convertPrice(
      toNum(cap.price_per_1k),
      cap.currency,
      displayCurrency,
      usdToCny,
    );
    const list = capsByCat.get(cap.category_id) ?? [];
    list.push({ capability: cap, vendor, convertedPrice });
    capsByCat.set(cap.category_id, list);
  }

  return categories
    .filter((c) => !c.is_deleted || (demandsByCat.get(c.id)?.total ?? 0) > 0)
    .map((category) => {
      const d = demandsByCat.get(category.id) ?? {
        total: 0,
        recent: 0,
        unsupported: 0,
        pending: 0,
        supported: 0,
      };
      const unmetDemands = d.unsupported + d.pending;
      const usableCapabilities = [...(capsByCat.get(category.id) ?? [])].sort(rankCapabilityChoice);

      const integratedCount = usableCapabilities.filter(
        (x) => x.vendor.status === 'integrated',
      ).length;
      const recommendedCount = usableCapabilities.filter(
        (x) => x.vendor.status === 'recommended' || x.vendor.status === 'testing',
      ).length;

      let lowestPrice: number | null = null;
      let lowestPriceVendor: Vendor | null = null;
      let bestSuccessRate: number | null = null;
      let fastestLatency: number | null = null;

      for (const item of usableCapabilities) {
        if (item.convertedPrice !== null) {
          if (lowestPrice === null || item.convertedPrice < lowestPrice) {
            lowestPrice = item.convertedPrice;
            lowestPriceVendor = item.vendor;
          }
        }
        const sr = toNum(item.capability.success_rate);
        if (sr !== null && (bestSuccessRate === null || sr > bestSuccessRate)) {
          bestSuccessRate = sr;
        }
        const lat = toNum(item.capability.avg_latency_sec);
        if (lat !== null && (fastestLatency === null || lat < fastestLatency)) {
          fastestLatency = lat;
        }
      }

      let supplyState: CategorySupplyState;
      if (d.total === 0 && usableCapabilities.length === 0) {
        supplyState = 'no_demand';
      } else if (integratedCount > 0) {
        supplyState = 'integrated';
      } else if (recommendedCount > 0) {
        supplyState = 'recommended';
      } else if (usableCapabilities.length > 0) {
        supplyState = 'candidate';
      } else {
        supplyState = d.total > 0 ? 'gap' : 'no_demand';
      }

      // 紧迫度：空白缺口权重最高，其次是未接入但有大量未满足需求的类型
      const stateMultiplier =
        supplyState === 'gap'
          ? 3
          : supplyState === 'candidate'
            ? 1.8
            : supplyState === 'recommended'
              ? 1.3
              : 0.4;
      const urgencyScore = Math.round(
        (unmetDemands * 10 + d.recent * 4 + d.total) * stateMultiplier,
      );

      return {
        category,
        totalDemands: d.total,
        recent30dDemands: d.recent,
        unmetDemands,
        unsupportedDemands: d.unsupported,
        pendingDemands: d.pending,
        supportedDemands: d.supported,
        usableCapabilities,
        integratedCount,
        recommendedCount,
        lowestPrice,
        lowestPriceVendor,
        bestSuccessRate,
        fastestLatency,
        topChoice: usableCapabilities[0] ?? null,
        supplyState,
        urgencyScore,
      };
    })
    .sort((a, b) => b.urgencyScore - a.urgencyScore || b.totalDemands - a.totalDemands);
}

export function buildVendorInsights(
  vendors: Vendor[],
  capabilities: VendorCapability[],
  tests: VendorTest[],
  records: RecordRow[],
  displayCurrency: CurrencyCode,
  usdToCny: number,
): VendorInsight[] {
  const totalDemandCount = records.length;
  const unmetRecords = records.filter((r) => r.result !== 'supported');
  const totalUnmetCount = unmetRecords.length;

  const demandCountByCat = new Map<string, number>();
  const unmetCountByCat = new Map<string, number>();
  for (const r of records) {
    demandCountByCat.set(r.category_id, (demandCountByCat.get(r.category_id) ?? 0) + 1);
    if (r.result !== 'supported') {
      unmetCountByCat.set(r.category_id, (unmetCountByCat.get(r.category_id) ?? 0) + 1);
    }
  }

  // 计算每个分类的市场最低价，用于衡量单个平台的相对价格竞争力
  const minPriceByCat = new Map<string, number>();
  const activeVendorIds = new Set(
    vendors.filter((v) => !v.is_archived && v.status !== 'rejected').map((v) => v.id),
  );
  for (const cap of capabilities) {
    if (!activeVendorIds.has(cap.vendor_id) || !isCapabilityUsable(cap.support_level)) continue;
    const p = convertPrice(toNum(cap.price_per_1k), cap.currency, displayCurrency, usdToCny);
    if (p !== null && p > 0) {
      const cur = minPriceByCat.get(cap.category_id);
      if (cur === undefined || p < cur) minPriceByCat.set(cap.category_id, p);
    }
  }

  const capsByVendor = new Map<string, VendorCapability[]>();
  for (const cap of capabilities) {
    const arr = capsByVendor.get(cap.vendor_id) ?? [];
    arr.push(cap);
    capsByVendor.set(cap.vendor_id, arr);
  }

  const testsByVendor = new Map<string, VendorTest[]>();
  for (const t of tests) {
    const arr = testsByVendor.get(t.vendor_id) ?? [];
    arr.push(t);
    testsByVendor.set(t.vendor_id, arr);
  }

  return vendors.map((vendor) => {
    const vCaps = capsByVendor.get(vendor.id) ?? [];
    const usableCaps = vCaps.filter((c) => isCapabilityUsable(c.support_level));
    const strongCount = usableCaps.filter((c) => c.support_level === 'strong').length;
    const coveredCategoryIds = new Set(usableCaps.map((c) => c.category_id));

    let coveredTotalDemands = 0;
    let coveredUnmetDemands = 0;
    for (const catId of coveredCategoryIds) {
      coveredTotalDemands += demandCountByCat.get(catId) ?? 0;
      coveredUnmetDemands += unmetCountByCat.get(catId) ?? 0;
    }

    const totalDemandCoveragePct = totalDemandCount
      ? Math.round((coveredTotalDemands / totalDemandCount) * 1000) / 10
      : 0;
    const unmetDemandCoveragePct = totalUnmetCount
      ? Math.round((coveredUnmetDemands / totalUnmetCount) * 1000) / 10
      : 0;

    const vTests = [...(testsByVendor.get(vendor.id) ?? [])].sort(
      (a, b) => b.test_date.localeCompare(a.test_date) || b.created_at.localeCompare(a.created_at),
    );
    const latestTest = vTests[0] ?? null;
    const latestStability = latestTest?.stability_status ?? null;

    // 成功率均值：优先取各能力实测成功率，没有则回退到最近测试记录
    const srList = usableCaps.map((c) => toNum(c.success_rate)).filter((n): n is number => n !== null);
    if (srList.length === 0) {
      for (const t of vTests.slice(0, 5)) {
        const sr = toNum(t.success_rate);
        if (sr !== null) srList.push(sr);
      }
    }
    const avgSuccessRate =
      srList.length > 0
        ? Math.round((srList.reduce((a, b) => a + b, 0) / srList.length) * 10) / 10
        : null;

    const latList = usableCaps
      .map((c) => toNum(c.avg_latency_sec))
      .filter((n): n is number => n !== null);
    if (latList.length === 0) {
      for (const t of vTests.slice(0, 5)) {
        const lat = toNum(t.avg_latency_sec);
        if (lat !== null) latList.push(lat);
      }
    }
    const avgLatencySec =
      latList.length > 0
        ? Math.round((latList.reduce((a, b) => a + b, 0) / latList.length) * 10) / 10
        : null;

    const priceList = usableCaps
      .map((c) => convertPrice(toNum(c.price_per_1k), c.currency, displayCurrency, usdToCny))
      .filter((n): n is number => n !== null);
    const avgConvertedPrice =
      priceList.length > 0
        ? Math.round((priceList.reduce((a, b) => a + b, 0) / priceList.length) * 100) / 100
        : null;

    const avgRating =
      Math.round(
        ((vendor.stability_score +
          vendor.speed_score +
          vendor.api_score +
          vendor.support_score +
          vendor.cost_score) /
          5) *
          10,
      ) / 10;

    // 1. 需求匹配力 (0-40)
    let demandFit = 0;
    if (totalUnmetCount > 0 || totalDemandCount > 0) {
      const unmetPart = totalUnmetCount > 0 ? (coveredUnmetDemands / totalUnmetCount) * 26 : 0;
      const totalPart = totalDemandCount > 0 ? (coveredTotalDemands / totalDemandCount) * 10 : 0;
      const strongBonus = Math.min(4, strongCount * 1.5);
      demandFit = Math.min(40, unmetPart + totalPart + strongBonus);
    } else {
      // 尚无需求记录时，按平台已录入的能力广度估算基础分
      demandFit = Math.min(32, usableCaps.length * 6 + strongCount * 2);
    }

    // 2. 稳定性与实测表现 (0-25)
    let stability = (vendor.stability_score / 5) * 15;
    if (avgSuccessRate !== null) {
      stability += Math.max(0, Math.min(10, ((avgSuccessRate - 60) / 40) * 10));
    } else {
      stability += (vendor.stability_score / 5) * 8;
    }
    if (latestStability === 'outage') stability = Math.max(0, stability - 12);
    else if (latestStability === 'degraded') stability = Math.max(0, stability - 7);
    else if (latestStability === 'fluctuating') stability = Math.max(0, stability - 3);
    else if (latestStability === 'stable') stability = Math.min(25, stability + 1.5);

    // 3. 成本与性价比 (0-20)
    let costValue = (vendor.cost_score / 5) * 12;
    const priceRatios: number[] = [];
    for (const c of usableCaps) {
      const p = convertPrice(toNum(c.price_per_1k), c.currency, displayCurrency, usdToCny);
      const minP = minPriceByCat.get(c.category_id);
      if (p !== null && p > 0 && minP !== undefined) {
        priceRatios.push(Math.min(1, minP / p));
      }
    }
    if (priceRatios.length > 0) {
      const avgRatio = priceRatios.reduce((a, b) => a + b, 0) / priceRatios.length;
      costValue += avgRatio * 8;
    } else {
      costValue += (vendor.cost_score / 5) * 6;
    }

    // 4. 接入体验与响应 (0-15)
    const developerExp =
      ((vendor.speed_score + vendor.api_score + vendor.support_score) / 15) * 15;

    const score: VendorScoreBreakdown = {
      demandFit: Math.round(demandFit),
      stability: Math.round(stability),
      costValue: Math.round(costValue),
      developerExp: Math.round(developerExp),
      total: Math.min(
        100,
        Math.round(demandFit + stability + costValue + developerExp),
      ),
    };

    const tags: string[] = [];
    if (coveredUnmetDemands > 0) tags.push(`可补齐 ${coveredUnmetDemands} 条未满足需求`);
    if (strongCount >= 2 || (avgSuccessRate !== null && avgSuccessRate >= 93)) tags.push('高稳表现');
    if (priceRatios.length > 0 && priceRatios.some((r) => r >= 0.99)) tags.push('含品类最低价');
    else if (vendor.cost_score >= 4) tags.push('性价比优');
    if (latestStability === 'outage' || latestStability === 'degraded') tags.push('近期稳定性告警');
    else if (latestStability === 'fluctuating') tags.push('偶发波动');

    let actionHint = '继续跟踪调研';
    if (vendor.status === 'integrated') {
      actionHint =
        latestStability === 'outage' || latestStability === 'degraded'
          ? '已接入 · 需关注故障与备切'
          : '已接入主力供应';
    } else if (vendor.status === 'rejected') {
      actionHint = '已评估暂不引入';
    } else if (latestStability === 'outage' || latestStability === 'degraded') {
      actionHint = '近期不稳定，建议复测后再定';
    } else if (score.total >= 75 && coveredUnmetDemands > 0) {
      actionHint = '强烈建议优先测试引入';
    } else if (score.total >= 65) {
      actionHint = '值得纳入候选并小流量压测';
    } else if (usableCaps.length === 0) {
      actionHint = '待补全支持类型与报价';
    }

    return {
      vendor,
      capabilities: vCaps,
      usableCapabilities: usableCaps,
      strongCount,
      coveredCategoryIds,
      coveredTotalDemands,
      coveredUnmetDemands,
      totalDemandCoveragePct,
      unmetDemandCoveragePct,
      avgRating,
      avgSuccessRate,
      avgLatencySec,
      avgConvertedPrice,
      testCount: vTests.length,
      latestTest,
      latestStability,
      score,
      tags,
      actionHint,
    };
  });
}

export interface ExecutiveRecommendation {
  totalDemands: number;
  unmetDemands: number;
  /** 至少有 1 家明确支持（strong / supported）的需求数 */
  confirmedSolvableDemands: number;
  confirmedSolvablePct: number;
  /** 含部分/需实测在内有候选的需求数 */
  solvableDemands: number;
  solvablePct: number;
  coveredCategoryCount: number;
  confirmedCategoryCount: number;
  activeCategoryCount: number;
  gapCategories: CategorySupplyInsight[];
  betaOnlyCategories: CategorySupplyInsight[];
  top3Categories: CategorySupplyInsight[];
  top3SharePct: number;
  /** 按公司真实需求占比加权计算的「最优组合官方千次价」（不虚构未公开成功率） */
  optimalComboEffectivePer1k: number | null;
  /** 按公司真实需求占比加权计算的「市场官方均价」 */
  marketAvgEffectivePer1k: number | null;
  /** 按公司真实需求占比加权计算的「高价单一方案」 */
  highBenchmarkEffectivePer1k: number | null;
  /** 组合方案相对高价基准节省百分比 */
  savingsPctVsHigh: number;
  /** 组合方案相对市场均价节省百分比 */
  savingsPctVsAvg: number;
  /** 已公开/实测成功率的数量与均值（未公开不参与估算） */
  publishedSuccessRateCount: number;
  recommendedAvgSuccessRate: number | null;
  recommendedAvgLatency: number | null;
  primaryPick: VendorInsight | null;
  costSaverPick: VendorInsight | null;
  backupPick: VendorInsight | null;
}

/** 计算面向管理层的加权成本测算与组合选型结论（严格按已核验官方数据计算，绝不虚构未公开成功率） */
export function buildExecutiveSummary(
  categoryInsights: CategorySupplyInsight[],
  vendorInsights: VendorInsight[],
  records: RecordRow[],
): ExecutiveRecommendation {
  const totalDemands = records.length;
  const unmetDemands = records.filter((r) => r.result !== 'supported').length;
  const activeCats = categoryInsights.filter((c) => !c.category.is_deleted);
  const demandedCats = activeCats.filter((c) => c.totalDemands > 0);
  const scopeCats = demandedCats.length > 0 ? demandedCats : activeCats;
  const coveredCategoryCount = scopeCats.filter((c) => c.usableCapabilities.length > 0).length;
  const confirmedCategoryCount = scopeCats.filter((c) =>
    c.usableCapabilities.some(
      (u) => u.capability.support_level === 'strong' || u.capability.support_level === 'supported',
    ),
  ).length;
  const gapCategories = categoryInsights.filter((c) => c.supplyState === 'gap' && c.totalDemands > 0);
  const betaOnlyCategories = categoryInsights.filter(
    (c) =>
      c.totalDemands > 0 &&
      c.usableCapabilities.length > 0 &&
      c.usableCapabilities.every((u) => u.capability.support_level === 'beta'),
  );

  const solvableCatIds = new Set(
    categoryInsights.filter((c) => c.usableCapabilities.length > 0).map((c) => c.category.id),
  );
  const confirmedCatIds = new Set(
    categoryInsights
      .filter((c) =>
        c.usableCapabilities.some(
          (u) =>
            u.capability.support_level === 'strong' || u.capability.support_level === 'supported',
        ),
      )
      .map((c) => c.category.id),
  );
  const solvableDemands = records.filter((r) => solvableCatIds.has(r.category_id)).length;
  const solvablePct = totalDemands ? Math.round((solvableDemands / totalDemands) * 1000) / 10 : 0;
  const confirmedSolvableDemands = records.filter((r) => confirmedCatIds.has(r.category_id)).length;
  const confirmedSolvablePct = totalDemands
    ? Math.round((confirmedSolvableDemands / totalDemands) * 1000) / 10
    : 0;

  const byDemandDesc = [...categoryInsights]
    .filter((c) => c.totalDemands > 0)
    .sort((a, b) => b.totalDemands - a.totalDemands);
  const top3Categories = byDemandDesc.slice(0, 3);
  const top3Count = top3Categories.reduce((s, c) => s + c.totalDemands, 0);
  const top3SharePct = totalDemands ? Math.round((top3Count / totalDemands) * 1000) / 10 : 0;

  // 按每类真实需求数量作为权重，严格基于官方公开千次价计算（不对未公开成功率造假折算）
  let weightSum = 0;
  let optWeightedSum = 0;
  let avgWeightedSum = 0;
  let highWeightedSum = 0;
  let bestSrWeightedSum = 0;
  let bestSrWeight = 0;
  let bestLatWeightedSum = 0;
  let bestLatWeight = 0;
  let publishedSuccessRateCount = 0;

  for (const cat of categoryInsights) {
    const w = cat.totalDemands > 0 ? cat.totalDemands : totalDemands === 0 ? 1 : 0;
    if (w === 0 || cat.usableCapabilities.length === 0) continue;

    // 若该类有明确支持（strong/supported）平台，优先按明确支持的官方价统计
    const confirmedCaps = cat.usableCapabilities.filter(
      (u) => u.capability.support_level === 'strong' || u.capability.support_level === 'supported',
    );
    const pool = confirmedCaps.length > 0 ? confirmedCaps : cat.usableCapabilities;

    const officialPrices: number[] = [];
    for (const item of pool) {
      if (item.convertedPrice !== null) {
        officialPrices.push(item.convertedPrice);
      }
      if (toNum(item.capability.success_rate) !== null) {
        publishedSuccessRateCount += 1;
      }
    }
    if (officialPrices.length > 0) {
      const minP = Math.min(...officialPrices);
      const maxP = Math.max(...officialPrices);
      const avgP = officialPrices.reduce((a, b) => a + b, 0) / officialPrices.length;
      optWeightedSum += minP * w;
      avgWeightedSum += avgP * w;
      highWeightedSum += maxP * w;
      weightSum += w;
    }

    if (cat.bestSuccessRate !== null) {
      bestSrWeightedSum += cat.bestSuccessRate * w;
      bestSrWeight += w;
    }
    if (cat.fastestLatency !== null) {
      bestLatWeightedSum += cat.fastestLatency * w;
      bestLatWeight += w;
    }
  }

  const optimalComboEffectivePer1k = weightSum > 0 ? optWeightedSum / weightSum : null;
  const marketAvgEffectivePer1k = weightSum > 0 ? avgWeightedSum / weightSum : null;
  const highBenchmarkEffectivePer1k = weightSum > 0 ? highWeightedSum / weightSum : null;

  const savingsPctVsHigh =
    optimalComboEffectivePer1k !== null &&
    highBenchmarkEffectivePer1k !== null &&
    highBenchmarkEffectivePer1k > 0
      ? Math.round((1 - optimalComboEffectivePer1k / highBenchmarkEffectivePer1k) * 100)
      : 0;

  const savingsPctVsAvg =
    optimalComboEffectivePer1k !== null &&
    marketAvgEffectivePer1k !== null &&
    marketAvgEffectivePer1k > 0
      ? Math.round((1 - optimalComboEffectivePer1k / marketAvgEffectivePer1k) * 100)
      : 0;

  const activeRanking = [...vendorInsights]
    .filter((v) => !v.vendor.is_archived && v.vendor.status !== 'rejected')
    .sort((a, b) => b.score.total - a.score.total || b.coveredTotalDemands - a.coveredTotalDemands);

  // 主力首选：综合分最高的 Token 级主力（优先海外/全球主力）
  const primaryPick =
    activeRanking.find((v) => v.vendor.region !== 'domestic' && v.strongCount >= 2) ??
    activeRanking[0] ??
    null;

  // 降本主力：国内图像坐标降本平台（优先覆盖最广/均价低）
  const costSaverPick =
    activeRanking
      .filter((v) => v.vendor.id !== primaryPick?.vendor.id && v.vendor.region === 'domestic')
      .sort((a, b) => b.coveredTotalDemands - a.coveredTotalDemands || (a.avgConvertedPrice ?? 999) - (b.avgConvertedPrice ?? 999))[0] ??
    [...activeRanking]
      .filter((v) => v.vendor.id !== primaryPick?.vendor.id && v.avgConvertedPrice !== null)
      .sort((a, b) => (a.avgConvertedPrice ?? 999) - (b.avgConvertedPrice ?? 999))[0] ??
    null;

  // 兜底灾备：覆盖最广的其他主力/备选（如 2Captcha / Anti-Captcha）
  const backupCandidates = activeRanking.filter(
    (v) =>
      v.vendor.id !== primaryPick?.vendor.id &&
      v.vendor.id !== costSaverPick?.vendor.id &&
      v.vendor.batch !== '长按专项',
  );
  const backupPick =
    [...backupCandidates].sort(
      (a, b) => b.usableCapabilities.length - a.usableCapabilities.length || b.score.total - a.score.total,
    )[0] ?? null;

  return {
    totalDemands,
    unmetDemands,
    confirmedSolvableDemands,
    confirmedSolvablePct,
    solvableDemands,
    solvablePct,
    coveredCategoryCount,
    confirmedCategoryCount,
    activeCategoryCount: scopeCats.length,
    gapCategories,
    betaOnlyCategories,
    top3Categories,
    top3SharePct,
    optimalComboEffectivePer1k,
    marketAvgEffectivePer1k,
    highBenchmarkEffectivePer1k,
    savingsPctVsHigh,
    savingsPctVsAvg,
    publishedSuccessRateCount,
    recommendedAvgSuccessRate:
      bestSrWeight > 0 ? Math.round((bestSrWeightedSum / bestSrWeight) * 10) / 10 : null,
    recommendedAvgLatency:
      bestLatWeight > 0 ? Math.round((bestLatWeightedSum / bestLatWeight) * 10) / 10 : null,
    primaryPick,
    costSaverPick,
    backupPick,
  };
}

/** 获取前端可一键复制执行的供应链升级 SQL */
export const SUPPLY_HUB_MIGRATION_SQL = `-- 验证码供应链情报中心（CAPTCHA Intelligence Hub）数据库升级脚本
-- 在 Supabase SQL Editor 粘贴执行一次即可（不影响原有需求表数据）

create table if not exists public.vendors (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(btrim(name)) between 1 and 60),
  website         text not null default '',
  docs_url        text not null default '',
  region          text not null default 'overseas' check (region in ('domestic', 'overseas', 'global')),
  payment_methods text not null default '',
  status          text not null default 'researching' check (status in ('researching', 'testing', 'recommended', 'integrated', 'backup', 'rejected')),
  stability_score smallint not null default 3 check (stability_score between 1 and 5),
  speed_score     smallint not null default 3 check (speed_score between 1 and 5),
  api_score       smallint not null default 3 check (api_score between 1 and 5),
  support_score   smallint not null default 3 check (support_score between 1 and 5),
  cost_score      smallint not null default 3 check (cost_score between 1 and 5),
  contact_info    text not null default '',
  pros            text not null default '',
  cons            text not null default '',
  summary         text not null default '',
  is_archived     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists vendors_name_active_idx on public.vendors (lower(btrim(name))) where is_archived = false;
create index if not exists vendors_status_idx on public.vendors (status);

create table if not exists public.vendor_capabilities (
  id               uuid primary key default gen_random_uuid(),
  vendor_id        uuid not null references public.vendors (id) on delete cascade,
  category_id      uuid not null references public.categories (id) on delete cascade,
  support_level    text not null default 'supported' check (support_level in ('strong', 'supported', 'beta', 'unsupported')),
  price_per_1k     numeric(10, 4),
  currency         text not null default 'USD' check (currency in ('USD', 'CNY')),
  success_rate     numeric(5, 2) check (success_rate is null or (success_rate >= 0 and success_rate <= 100)),
  avg_latency_sec  numeric(6, 2) check (avg_latency_sec is null or avg_latency_sec >= 0),
  pricing_note     text not null default '',
  last_verified_at date,
  note             text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (vendor_id, category_id)
);
create index if not exists vendor_capabilities_vendor_idx   on public.vendor_capabilities (vendor_id);
create index if not exists vendor_capabilities_category_idx on public.vendor_capabilities (category_id);

create table if not exists public.vendor_tests (
  id               uuid primary key default gen_random_uuid(),
  vendor_id        uuid not null references public.vendors (id) on delete cascade,
  category_id      uuid references public.categories (id) on delete set null,
  test_date        date not null default ((now() at time zone 'Asia/Shanghai')::date),
  sample_size      integer check (sample_size is null or sample_size > 0),
  success_rate     numeric(5, 2) check (success_rate is null or (success_rate >= 0 and success_rate <= 100)),
  avg_latency_sec  numeric(6, 2) check (avg_latency_sec is null or avg_latency_sec >= 0),
  stability_status text not null default 'stable' check (stability_status in ('stable', 'fluctuating', 'degraded', 'outage')),
  tester           text not null default '',
  summary          text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists vendor_tests_vendor_idx   on public.vendor_tests (vendor_id);
create index if not exists vendor_tests_category_idx on public.vendor_tests (category_id);
create index if not exists vendor_tests_date_idx     on public.vendor_tests (test_date desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists vendors_touch on public.vendors;
create trigger vendors_touch before update on public.vendors for each row execute function public.touch_updated_at();
drop trigger if exists vendor_capabilities_touch on public.vendor_capabilities;
create trigger vendor_capabilities_touch before update on public.vendor_capabilities for each row execute function public.touch_updated_at();
drop trigger if exists vendor_tests_touch on public.vendor_tests;
create trigger vendor_tests_touch before update on public.vendor_tests for each row execute function public.touch_updated_at();

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.vendors             to anon, authenticated;
grant select, insert, update, delete on public.vendor_capabilities to anon, authenticated;
grant select, insert, update, delete on public.vendor_tests        to anon, authenticated;

alter table public.vendors             enable row level security;
alter table public.vendor_capabilities enable row level security;
alter table public.vendor_tests        enable row level security;

drop policy if exists "open access" on public.vendors;
create policy "open access" on public.vendors for all to anon, authenticated using (true) with check (true);
drop policy if exists "open access" on public.vendor_capabilities;
create policy "open access" on public.vendor_capabilities for all to anon, authenticated using (true) with check (true);
drop policy if exists "open access" on public.vendor_tests;
create policy "open access" on public.vendor_tests for all to anon, authenticated using (true) with check (true);

alter table public.vendors             replica identity full;
alter table public.vendor_capabilities replica identity full;
alter table public.vendor_tests        replica identity full;

do $$ begin alter publication supabase_realtime add table public.vendors; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.vendor_capabilities; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.vendor_tests; exception when duplicate_object then null; end $$;`;
