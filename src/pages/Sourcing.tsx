import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import CurrencyBar from '../components/CurrencyBar';
import EChart from '../components/EChart';
import TestLogModal from '../components/TestLogModal';
import VendorDetailModal from '../components/VendorDetailModal';
import VendorFormModal from '../components/VendorFormModal';
import CapabilityMatrixModal from '../components/CapabilityMatrixModal';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import {
  CATEGORY_SUPPLY_LABEL,
  CATEGORY_SUPPLY_STYLE,
  buildCategoryInsights,
  buildVendorInsights,
  convertPrice,
  formatPrice,
  isCapabilityUsable,
} from '../lib/intelligence';
import {
  CURRENCY_SYMBOL,
  STABILITY_STATUS_LABEL,
  STABILITY_STATUS_STYLE,
  SUPPORT_LEVEL_LABEL,
  SUPPORT_LEVEL_STYLE,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUS_STYLE,
  type Vendor,
  type VendorStatus,
} from '../lib/types';

type GapFilter = 'all' | 'urgent' | 'unmet';
type CandidateFilter = 'candidates' | 'all' | 'integrated';

const STATUS_DOT_COLOR: Record<VendorStatus, string> = {
  integrated: '#10b981',
  recommended: '#2563eb',
  testing: '#8b5cf6',
  researching: '#0ea5e9',
  backup: '#64748b',
  rejected: '#f43f5e',
};

export default function Sourcing() {
  const {
    categories,
    records,
    vendors,
    capabilities,
    tests,
    displayCurrency,
    usdToCny,
    updateVendorStatus,
  } = useData();
  const { permissions } = useV3();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCatId = searchParams.get('category') ?? '';

  const [gapFilter, setGapFilter] = useState<GapFilter>('all');
  const [candidateFilter, setCandidateFilter] = useState<CandidateFilter>('candidates');
  const [compareSort, setCompareSort] = useState<'rank' | 'price' | 'success' | 'latency'>('rank');
  const [monthlyK, setMonthlyK] = useState<number>(500); // 默认按 50 万次/月（500 千次）测算成本

  const [vendorFormOpen, setVendorFormOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [capVendor, setCapVendor] = useState<Vendor | null>(null);
  const [detailVendorId, setDetailVendorId] = useState<string | null>(null);
  const [testModal, setTestModal] = useState<{ open: boolean; vendorId?: string; catId?: string }>({
    open: false,
  });

  const activeVendors = useMemo(() => vendors.filter((v) => !v.is_archived), [vendors]);

  const categoryInsights = useMemo(
    () =>
      buildCategoryInsights(
        categories,
        records,
        activeVendors,
        capabilities,
        displayCurrency,
        usdToCny,
      ),
    [categories, records, activeVendors, capabilities, displayCurrency, usdToCny],
  );

  const vendorInsights = useMemo(
    () =>
      buildVendorInsights(
        activeVendors,
        capabilities,
        tests,
        records,
        displayCurrency,
        usdToCny,
      ).sort((a, b) => b.score.total - a.score.total || b.coveredUnmetDemands - a.coveredUnmetDemands),
    [activeVendors, capabilities, tests, records, displayCurrency, usdToCny],
  );

  const vendorInsightMap = useMemo(() => {
    const map = new Map<string, (typeof vendorInsights)[number]>();
    for (const vi of vendorInsights) map.set(vi.vendor.id, vi);
    return map;
  }, [vendorInsights]);

  const detailInsight = detailVendorId ? vendorInsightMap.get(detailVendorId) ?? null : null;

  const activeCatInsights = useMemo(
    () => categoryInsights.filter((c) => !c.category.is_deleted || c.totalDemands > 0),
    [categoryInsights],
  );

  const kpis = useMemo(() => {
    const activeCats = categoryInsights.filter((c) => !c.category.is_deleted);
    const coveredCats = activeCats.filter((c) => c.usableCapabilities.length > 0).length;
    const gapCats = activeCats.filter((c) => c.supplyState === 'gap').length;
    const totalUnmet = records.filter((r) => r.result !== 'supported').length;
    const solvableCatIds = new Set(
      categoryInsights.filter((c) => c.usableCapabilities.length > 0).map((c) => c.category.id),
    );
    const solvableUnmet = records.filter(
      (r) => r.result !== 'supported' && solvableCatIds.has(r.category_id),
    ).length;
    const integratedVendors = activeVendors.filter((v) => v.status === 'integrated').length;
    const recommendedVendors = activeVendors.filter(
      (v) => v.status === 'recommended' || v.status === 'testing',
    ).length;
    return {
      totalCats: activeCats.length,
      coveredCats,
      gapCats,
      totalUnmet,
      solvableUnmet,
      integratedVendors,
      recommendedVendors,
    };
  }, [categoryInsights, records, activeVendors]);

  const filteredCategories = useMemo(() => {
    return activeCatInsights.filter((item) => {
      if (gapFilter === 'urgent') {
        return item.supplyState === 'gap' || item.supplyState === 'candidate' || item.supplyState === 'recommended';
      }
      if (gapFilter === 'unmet') return item.unmetDemands > 0;
      return true;
    });
  }, [activeCatInsights, gapFilter]);

  const selectedInsight = useMemo(
    () => categoryInsights.find((c) => c.category.id === selectedCatId) ?? null,
    [categoryInsights, selectedCatId],
  );

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  // 横向比价明细行（选中单个验证码类型时聚焦该类型，未选中时展示全部可用报价）
  const comparisonRows = useMemo(() => {
    const vendorMap = new Map(activeVendors.map((v) => [v.id, v]));
    const rows = capabilities
      .filter((cap) => {
        if (!isCapabilityUsable(cap.support_level)) return false;
        const v = vendorMap.get(cap.vendor_id);
        if (!v || v.status === 'rejected') return false;
        if (selectedCatId && cap.category_id !== selectedCatId) return false;
        return true;
      })
      .map((cap) => {
        const vendor = vendorMap.get(cap.vendor_id)!;
        const vi = vendorInsightMap.get(vendor.id);
        const convertedPrice = convertPrice(
          cap.price_per_1k,
          cap.currency,
          displayCurrency,
          usdToCny,
        );
        return {
          cap,
          vendor,
          vi,
          categoryName: categoryNameMap.get(cap.category_id) ?? '未知类型',
          convertedPrice,
        };
      });

    rows.sort((a, b) => {
      if (compareSort === 'price') {
        if (a.convertedPrice === null && b.convertedPrice === null) return 0;
        if (a.convertedPrice === null) return 1;
        if (b.convertedPrice === null) return -1;
        return a.convertedPrice - b.convertedPrice;
      }
      if (compareSort === 'success') {
        return (b.cap.success_rate ?? -1) - (a.cap.success_rate ?? -1);
      }
      if (compareSort === 'latency') {
        return (a.cap.avg_latency_sec ?? 999) - (b.cap.avg_latency_sec ?? 999);
      }
      return (b.vi?.score.total ?? 0) - (a.vi?.score.total ?? 0);
    });
    return rows;
  }, [
    capabilities,
    activeVendors,
    selectedCatId,
    vendorInsightMap,
    displayCurrency,
    usdToCny,
    categoryNameMap,
    compareSort,
  ]);

  const minPriceInComparison = useMemo(() => {
    if (!selectedCatId) return null;
    let min: number | null = null;
    for (const r of comparisonRows) {
      if (r.convertedPrice !== null && (min === null || r.convertedPrice < min)) {
        min = r.convertedPrice;
      }
    }
    return min;
  }, [comparisonRows, selectedCatId]);

  // 散点图：千次折算价格 vs 成功率（左上角 = 高性价比高稳定黄金区）
  const scatterOption = useMemo(() => {
    const points = comparisonRows
      .filter((r) => r.convertedPrice !== null && r.cap.success_rate !== null)
      .map((r) => ({
        name: `${r.vendor.name}${selectedCatId ? '' : ` · ${r.categoryName}`}`,
        value: [
          Number(r.convertedPrice!.toFixed(2)),
          Number(r.cap.success_rate!.toFixed(1)),
          r.vendor.stability_score,
          r.cap.avg_latency_sec,
          VENDOR_STATUS_LABEL[r.vendor.status],
        ],
        itemStyle: { color: STATUS_DOT_COLOR[r.vendor.status] },
      }));

    const sym = CURRENCY_SYMBOL[displayCurrency];
    return {
      grid: { left: 16, right: 24, top: 24, bottom: 28, containLabel: true },
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: [number, number, number, number | null, string] }) =>
          `<strong>${p.name}</strong><br/>折算千次价：${sym}${p.value[0]}<br/>实测成功率：${p.value[1]}%<br/>平均耗时：${p.value[3] !== null ? `${p.value[3]}s` : '未记录'}<br/>平台状态：${p.value[4]}`,
      },
      xAxis: {
        type: 'value',
        name: `千次价 (${sym})`,
        nameLocation: 'middle',
        nameGap: 22,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLabel: { color: '#64748b', formatter: `{value}` },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'value',
        name: '成功率 (%)',
        min: (v: { min: number }) => Math.max(0, Math.floor((v.min - 5) / 5) * 5),
        max: 100,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLabel: { color: '#64748b', formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => 12 + (val[2] ?? 3) * 3,
          data: points,
          label: {
            show: true,
            position: 'top',
            formatter: '{b}',
            fontSize: 11,
            color: '#334155',
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#cbd5e1', type: 'dashed' },
            data: [{ yAxis: 90, name: '90% 稳定线' }],
          },
        },
      ],
    };
  }, [comparisonRows, selectedCatId, displayCurrency]);

  const scatterPointCount = useMemo(
    () => comparisonRows.filter((r) => r.convertedPrice !== null && r.cap.success_rate !== null).length,
    [comparisonRows],
  );

  // 月度成本对比测算：严格基于官方公开单价；仅当该平台明确公开或实测了成功率时才附带折算，绝不虚构未公开成功率
  const costRows = useMemo(() => {
    const byVendor = new Map<
      string,
      {
        vendor: Vendor;
        prices: number[];
        rates: number[];
        latencies: number[];
      }
    >();
    for (const row of comparisonRows) {
      if (row.convertedPrice === null) continue;
      const cur = byVendor.get(row.vendor.id) ?? {
        vendor: row.vendor,
        prices: [],
        rates: [],
        latencies: [],
      };
      cur.prices.push(row.convertedPrice);
      if (row.cap.success_rate !== null) cur.rates.push(row.cap.success_rate);
      if (row.cap.avg_latency_sec !== null) cur.latencies.push(row.cap.avg_latency_sec);
      byVendor.set(row.vendor.id, cur);
    }

    const items = [...byVendor.values()].map((x) => {
      const nominalPer1k = x.prices.reduce((a, b) => a + b, 0) / x.prices.length;
      const successRate: number | null =
        x.rates.length > 0 ? x.rates.reduce((a, b) => a + b, 0) / x.rates.length : null;
      const effectivePer1k =
        successRate !== null ? nominalPer1k / Math.max(0.5, successRate / 100) : nominalPer1k;
      const monthlyCost = nominalPer1k * monthlyK;
      const avgLatency =
        x.latencies.length > 0
          ? x.latencies.reduce((a, b) => a + b, 0) / x.latencies.length
          : null;
      return {
        vendor: x.vendor,
        capCount: x.prices.length,
        nominalPer1k,
        successRate,
        effectivePer1k,
        monthlyCost,
        avgLatency,
      };
    });

    items.sort((a, b) => a.monthlyCost - b.monthlyCost);
    const maxCost = items.length > 0 ? items[items.length - 1].monthlyCost : 0;
    return items.map((item) => ({
      ...item,
      savingsVsMax: Math.max(0, maxCost - item.monthlyCost),
    }));
  }, [comparisonRows, monthlyK]);

  const costChartOption = useMemo(() => {
    const ordered = [...costRows].reverse();
    const sym = CURRENCY_SYMBOL[displayCurrency];
    return {
      grid: { left: 8, right: 64, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { name: string; value: number }[]) =>
          `${params[0].name}<br/>月有效成本：${sym}${params[0].value.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`,
      },
      xAxis: {
        type: 'value',
        axisLabel: { color: '#94a3b8', formatter: `${sym}{value}` },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'category',
        data: ordered.map((r) => r.vendor.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#334155', width: 110, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 22,
          data: ordered.map((r, i) => ({
            value: Math.round(r.monthlyCost),
            itemStyle: {
              color: i === ordered.length - 1 ? '#10b981' : '#3b82f6',
              borderRadius: [0, 4, 4, 0],
            },
          })),
          label: {
            show: true,
            position: 'right',
            color: '#334155',
            fontSize: 11,
            formatter: (p: { value: number }) =>
              `${sym}${p.value.toLocaleString('zh-CN')}`,
          },
        },
      ],
    };
  }, [costRows, displayCurrency]);

  // 值得引入的平台排行
  const rankedVendors = useMemo(() => {
    return vendorInsights.filter((vi) => {
      if (candidateFilter === 'candidates') {
        return vi.vendor.status !== 'integrated' && vi.vendor.status !== 'rejected';
      }
      if (candidateFilter === 'integrated') {
        return vi.vendor.status === 'integrated';
      }
      return vi.vendor.status !== 'rejected';
    });
  }, [vendorInsights, candidateFilter]);

  const rankingChartOption = useMemo(() => {
    const top = [...rankedVendors].slice(0, 8).reverse();
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: {
        bottom: 0,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: '#64748b', fontSize: 11 },
      },
      grid: { left: 8, right: 24, top: 8, bottom: 32, containLabel: true },
      xAxis: {
        type: 'value',
        max: 100,
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'category',
        data: top.map((v) => v.vendor.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#334155', width: 110, overflow: 'truncate' },
      },
      series: [
        {
          name: '需求匹配 (40)',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 22,
          itemStyle: { color: '#2563eb' },
          data: top.map((v) => v.score.demandFit),
        },
        {
          name: '稳定性 (25)',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#10b981' },
          data: top.map((v) => v.score.stability),
        },
        {
          name: '性价比 (20)',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#f59e0b' },
          data: top.map((v) => v.score.costValue),
        },
        {
          name: '接入体验 (15)',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#8b5cf6', borderRadius: [0, 4, 4, 0] },
          data: top.map((v) => v.score.developerExp),
        },
      ],
    };
  }, [rankedVendors]);

  function selectCategory(id: string) {
    if (id) setSearchParams({ category: id });
    else setSearchParams({});
  }

  async function quickChangeVendorStatus(vendorId: string, status: VendorStatus) {
    await updateVendorStatus(vendorId, status);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">供需匹配与选型中心</h1>
          <p className="mt-1 text-sm text-slate-500">
            将公司真实客户需求与上游打码平台能力实时关联，快速识别能力缺口、横向比价并筛选值得引入的平台
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CurrencyBar />
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => setTestModal({ open: true, catId: selectedCatId || undefined })}
            disabled={activeVendors.length === 0}
          >
            + 录入实测
          </button>
          <button
            type="button"
            className="btn-primary text-xs"
            onClick={() => {
              setEditingVendor(null);
              setVendorFormOpen(true);
            }}
          >
            + 新增上游平台
          </button>
        </div>
      </div>

      <div className="space-y-6">
          {/* 4 张核心供需联动 KPI 卡 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card p-5">
              <div className="text-sm text-slate-500">需求类型上游覆盖率</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular-nums text-brand-600">
                  {kpis.totalCats ? Math.round((kpis.coveredCats / kpis.totalCats) * 100) : 0}%
                </span>
                <span className="text-xs text-slate-400">
                  {kpis.coveredCats} / {kpis.totalCats} 类有平台支持
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-400">按当前启用验证码分类实时统计</div>
            </div>

            <div className="card p-5">
              <div className="text-sm text-slate-500">未满足需求可解比例</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular-nums text-slate-900">
                  {kpis.totalUnmet ? Math.round((kpis.solvableUnmet / kpis.totalUnmet) * 100) : 100}%
                </span>
                <span className="text-xs text-slate-400">
                  {kpis.solvableUnmet} / {kpis.totalUnmet} 条有候选方案
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-400">针对「不支持 + 待处理」客户需求</div>
            </div>

            <div className="card p-5">
              <div className="text-sm text-slate-500">供应空白缺口</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-3xl font-semibold tabular-nums ${
                    kpis.gapCats > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {kpis.gapCats}
                </span>
                <span className="text-xs text-slate-400">类验证码急需寻源</span>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {kpis.gapCats > 0 ? '已有客户需求但暂无可用上游平台' : '所有有需求的验证码类型均已找到候选'}
              </div>
            </div>

            <div className="card p-5">
              <div className="text-sm text-slate-500">上游平台储备</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular-nums text-emerald-600">
                  {kpis.integratedVendors}
                </span>
                <span className="text-xs text-slate-500">
                  已接入 · <strong className="text-brand-600">{kpis.recommendedVendors}</strong> 推荐/测试中
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-400">活跃平台共 {activeVendors.length} 家</div>
            </div>
          </div>

          {/* 板块一：需求缺口与供应匹配总表 */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  一、验证码需求缺口与上游供应匹配
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  按寻源紧迫度排序；点击任意行可在下方展开该类型的全市场比价与稳定性对比
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {[
                  { id: 'all' as GapFilter, label: `全部 (${activeCatInsights.length})` },
                  { id: 'unmet' as GapFilter, label: '有未满足需求' },
                  { id: 'urgent' as GapFilter, label: '缺口 / 待引入' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGapFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      gapFilter === tab.id
                        ? 'bg-white text-brand-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">验证码类型</th>
                    <th className="px-4 py-3 font-medium">公司需求（近30天 / 总量）</th>
                    <th className="px-4 py-3 font-medium">未满足缺口</th>
                    <th className="px-4 py-3 font-medium">供应状态</th>
                    <th className="px-4 py-3 font-medium">可用平台</th>
                    <th className="px-4 py-3 font-medium">市场最低千次价</th>
                    <th className="px-4 py-3 font-medium">最高成功率</th>
                    <th className="px-4 py-3 font-medium">首选平台</th>
                    <th className="px-4 py-3 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCategories.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                        当前筛选条件下没有验证码类型
                      </td>
                    </tr>
                  ) : (
                    filteredCategories.map((item) => {
                      const isSelected = selectedCatId === item.category.id;
                      return (
                        <tr
                          key={item.category.id}
                          onClick={() =>
                            selectCategory(isSelected ? '' : item.category.id)
                          }
                          className={`cursor-pointer transition ${
                            isSelected ? 'bg-brand-50/60' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  isSelected ? 'bg-brand-600' : 'bg-slate-300'
                                }`}
                              />
                              <span className="font-medium text-slate-900">
                                {item.category.name}
                                {item.category.is_deleted ? '（已停用）' : ''}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
                            <span className="font-medium">{item.recent30dDemands}</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="text-slate-500">{item.totalDemands}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                            {item.unmetDemands > 0 ? (
                              <span className="font-semibold text-rose-600">
                                {item.unmetDemands} 条
                                <span className="ml-1 text-[11px] font-normal text-slate-400">
                                  ({item.unsupportedDemands}不支持·{item.pendingDemands}待处理)
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">0</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${CATEGORY_SUPPLY_STYLE[item.supplyState]}`}
                            >
                              {CATEGORY_SUPPLY_LABEL[item.supplyState]}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
                            {item.usableCapabilities.length} 家
                            {item.integratedCount > 0 && (
                              <span className="ml-1 text-xs text-emerald-600">
                                ({item.integratedCount}已接入)
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                            {item.lowestPrice !== null ? (
                              <div>
                                <span className="font-medium text-slate-900">
                                  {formatPrice(item.lowestPrice, displayCurrency)}
                                </span>
                                {item.lowestPriceVendor && (
                                  <span className="ml-1.5 text-xs text-slate-400">
                                    {item.lowestPriceVendor.name}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
                            {item.bestSuccessRate !== null ? `${item.bestSuccessRate}%` : '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {item.topChoice ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDetailVendorId(item.topChoice!.vendor.id);
                                }}
                                className="text-xs font-medium text-brand-600 hover:underline"
                              >
                                {item.topChoice.vendor.name}
                              </button>
                            ) : (
                              <span className="text-xs text-rose-500">暂无候选</span>
                            )}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                selectCategory(isSelected ? '' : item.category.id)
                              }
                              className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                            >
                              {isSelected ? '取消聚焦' : '比价'}
                            </button>
                            <Link
                              to={`/records?category=${item.category.id}`}
                              className="ml-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              需求明细
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 板块二：同类平台横向比价 + 性价比象限散点图 */}
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="card overflow-hidden xl:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    二、价格与稳定性横向比对
                    {selectedInsight && (
                      <span className="ml-2 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                        {selectedInsight.category.name}
                      </span>
                    )}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedInsight
                      ? `共 ${comparisonRows.length} 家上游支持此类型 · 需求 ${selectedInsight.totalDemands} 条（未满足 ${selectedInsight.unmetDemands} 条）`
                      : '展示全部平台能力报价；可在上方或右侧选择具体验证码类型做精准比价'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="input w-auto py-1 text-xs"
                    value={selectedCatId}
                    onChange={(e) => selectCategory(e.target.value)}
                  >
                    <option value="">全部验证码类型</option>
                    {categories
                      .filter((c) => !c.is_deleted)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  <select
                    className="input w-auto py-1 text-xs"
                    value={compareSort}
                    onChange={(e) =>
                      setCompareSort(e.target.value as 'rank' | 'price' | 'success' | 'latency')
                    }
                  >
                    <option value="rank">按引入价值排序</option>
                    <option value="price">按千次价格从低到高</option>
                    <option value="success">按成功率从高到低</option>
                    <option value="latency">按耗时从快到慢</option>
                  </select>
                </div>
              </div>

              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">上游平台</th>
                      {!selectedCatId && <th className="px-3 py-2.5 font-medium">验证码类型</th>}
                      <th className="px-3 py-2.5 font-medium">支持度</th>
                      <th className="px-3 py-2.5 font-medium">千次折算价</th>
                      <th className="px-3 py-2.5 font-medium">成功率</th>
                      <th className="px-3 py-2.5 font-medium">耗时</th>
                      <th className="px-3 py-2.5 font-medium">近期稳定性</th>
                      <th className="px-3 py-2.5 text-right font-medium">详情</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {comparisonRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={selectedCatId ? 7 : 8}
                          className="px-4 py-12 text-center text-slate-400"
                        >
                          {selectedInsight
                            ? `暂无上游平台支持「${selectedInsight.category.name}」，请前往上游平台库录入候选平台`
                            : '暂无报价数据，请先在「上游平台库」新增平台并配置能力与报价'}
                        </td>
                      </tr>
                    ) : (
                      comparisonRows.map(({ cap, vendor, vi, categoryName, convertedPrice }) => {
                        const isLowest =
                          minPriceInComparison !== null &&
                          convertedPrice !== null &&
                          Math.abs(convertedPrice - minPriceInComparison) < 0.0001;
                        return (
                          <tr key={cap.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <button
                                type="button"
                                onClick={() => setDetailVendorId(vendor.id)}
                                className="font-medium text-slate-900 hover:text-brand-600"
                              >
                                {vendor.name}
                              </button>
                              <span
                                className={`ml-1.5 inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${VENDOR_STATUS_STYLE[vendor.status]}`}
                              >
                                {VENDOR_STATUS_LABEL[vendor.status]}
                              </span>
                            </td>
                            {!selectedCatId && (
                              <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                {categoryName}
                              </td>
                            )}
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_LEVEL_STYLE[cap.support_level]}`}
                              >
                                {SUPPORT_LEVEL_LABEL[cap.support_level]}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                              <div className="flex items-center gap-1">
                                <span className="font-semibold text-slate-900">
                                  {formatPrice(convertedPrice, displayCurrency)}
                                </span>
                                {isLowest && (
                                  <span className="rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    最低
                                  </span>
                                )}
                              </div>
                              {cap.price_per_1k !== null && cap.currency !== displayCurrency && (
                                <div className="text-[10px] text-slate-400">
                                  原 {formatPrice(cap.price_per_1k, cap.currency)}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 tabular-nums font-medium text-slate-800">
                              {cap.success_rate !== null ? (
                                <span>
                                  {cap.success_rate}%
                                  {cap.metric_source === 'official' && (
                                    <span className="ml-1 text-[10px] font-normal text-slate-400">
                                      (官网)
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="font-normal text-slate-400">未公开</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600">
                              {cap.avg_latency_sec !== null ? `${cap.avg_latency_sec}s` : '未公开'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              {vi?.latestStability ? (
                                <span
                                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${STABILITY_STATUS_STYLE[vi.latestStability]}`}
                                >
                                  {STABILITY_STATUS_LABEL[vi.latestStability]}
                                </span>
                              ) : (
                                <span className="text-slate-400">评分 {vendor.stability_score}/5</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setDetailVendorId(vendor.id)}
                                className="rounded px-2 py-1 font-medium text-brand-600 hover:bg-brand-50"
                              >
                                详情
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card p-5 xl:col-span-5">
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">价格 × 成功率 性价比象限</h2>
                <span className="text-xs text-slate-400">越靠左上角越优选</span>
              </div>
              {scatterPointCount === 0 ? (
                <div className="flex h-[340px] flex-col items-center justify-center text-center text-xs text-slate-400">
                  <div>同时录入「千次报价」与「实测成功率」后自动生成选型象限图</div>
                </div>
              ) : (
                <EChart option={scatterOption} height={350} />
              )}
            </div>
          </section>

          {/* 板块三：月度调用成本对比测算 */}
          {costRows.length > 0 && (
            <section className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      三、月度官方账单成本对比测算
                      {selectedInsight && (
                        <span className="ml-2 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                          {selectedInsight.category.name}
                        </span>
                      )}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      严格按官方公开千次单价测算月账单（未公开成功率的平台不虚构折算，已公开/实测平台额外列出折算参考价）
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500">预估月调用量：</span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                    {[
                      { k: 100, label: '10万次' },
                      { k: 500, label: '50万次' },
                      { k: 1000, label: '100万次' },
                      { k: 3000, label: '300万次' },
                    ].map((opt) => (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => setMonthlyK(opt.k)}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          monthlyK === opt.k
                            ? 'bg-white text-brand-700 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-slate-200 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
                <div className="p-5 xl:col-span-5">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                    <span>月有效成本对比（绿色为最优成本）</span>
                    <span>{(monthlyK / 10).toFixed(0)} 万次/月</span>
                  </div>
                  <EChart
                    option={costChartOption}
                    height={Math.max(220, costRows.length * 38 + 24)}
                  />
                </div>

                <div className="overflow-x-auto xl:col-span-7">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">上游平台</th>
                        <th className="px-3 py-2.5 font-medium">官方千次价</th>
                        <th className="px-3 py-2.5 font-medium">成功率（口径）</th>
                        <th className="px-3 py-2.5 font-medium">折算参考价</th>
                        <th className="px-3 py-2.5 font-medium">官方标价月账单</th>
                        <th className="px-4 py-2.5 text-right font-medium">相比最高价差额</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {costRows.map((row, idx) => (
                        <tr key={row.vendor.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => setDetailVendorId(row.vendor.id)}
                              className="font-medium text-slate-900 hover:text-brand-600"
                            >
                              {row.vendor.name}
                            </button>
                            {idx === 0 && (
                              <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                成本最优
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600">
                            {formatPrice(row.nominalPer1k, displayCurrency)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">
                            {row.successRate !== null ? (
                              <span>{row.successRate.toFixed(1)}%</span>
                            ) : (
                              <span className="text-slate-400">未公开</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums text-slate-900">
                            {row.successRate !== null ? (
                              formatPrice(row.effectivePer1k, displayCurrency)
                            ) : (
                              <span className="font-normal text-slate-400">待实测</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums text-brand-700">
                            {CURRENCY_SYMBOL[displayCurrency]}
                            {Math.round(row.monthlyCost).toLocaleString('zh-CN')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                            {row.savingsVsMax > 0 ? (
                              <span className="font-medium text-emerald-600">
                                省 {CURRENCY_SYMBOL[displayCurrency]}
                                {Math.round(row.savingsVsMax).toLocaleString('zh-CN')}/月
                              </span>
                            ) : (
                              <span className="text-slate-400">基准高价</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* 板块四：哪些平台值得引入（综合推荐排行与决策台） */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  四、平台引入价值排行（哪些平台值得引入）
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  综合模型 = 需求匹配力 (40%) + 稳定性与实测 (25%) + 价格竞争力 (20%) + 接入与服务 (15%)
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {[
                  { id: 'candidates' as CandidateFilter, label: '待引入候选池' },
                  { id: 'all' as CandidateFilter, label: '全部活跃平台' },
                  { id: 'integrated' as CandidateFilter, label: '已接入平台' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCandidateFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      candidateFilter === tab.id
                        ? 'bg-white text-brand-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {rankedVendors.length === 0 ? (
              <div className="px-5 py-14 text-center text-sm text-slate-400">
                当前分组暂无上游平台，点击右上角「+ 新增上游平台」开始录入市场情报
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-0 divide-y divide-slate-200 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
                <div className="p-5 xl:col-span-5">
                  <div className="mb-2 text-xs font-medium text-slate-500">
                    Top {Math.min(8, rankedVendors.length)} 综合引入价值分拆解
                  </div>
                  <EChart
                    option={rankingChartOption}
                    height={Math.max(260, Math.min(8, rankedVendors.length) * 42 + 40)}
                  />
                </div>

                <div className="overflow-x-auto xl:col-span-7">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="w-12 px-4 py-2.5 text-center font-medium">排名</th>
                        <th className="px-3 py-2.5 font-medium">平台 & 选型建议</th>
                        <th className="px-3 py-2.5 font-medium">引入价值分</th>
                        <th className="px-3 py-2.5 font-medium">需求覆盖</th>
                        <th className="px-3 py-2.5 font-medium">实测均稳 / 均价</th>
                        <th className="px-4 py-2.5 font-medium">决策状态</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rankedVendors.map((vi, idx) => (
                        <tr key={vi.vendor.id} className="align-top hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                                idx === 0
                                  ? 'bg-brand-600 text-white'
                                  : idx === 1
                                    ? 'bg-brand-100 text-brand-700'
                                    : idx === 2
                                      ? 'bg-slate-200 text-slate-700'
                                      : 'text-slate-400'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setDetailVendorId(vi.vendor.id)}
                              className="text-sm font-semibold text-slate-900 hover:text-brand-600"
                            >
                              {vi.vendor.name}
                            </button>
                            <div className="mt-0.5 text-[11px] text-slate-500">{vi.actionHint}</div>
                            {vi.tags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {vi.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <div className="text-base font-bold tabular-nums text-brand-600">
                              {vi.score.total}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              需{vi.score.demandFit} 稳{vi.score.stability} 价{vi.score.costValue}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                            <div className="font-medium text-slate-900">
                              未满足 {vi.coveredUnmetDemands} 条
                            </div>
                            <div className="text-[11px] text-slate-400">
                              总覆盖 {vi.totalDemandCoveragePct}% ({vi.usableCapabilities.length}类)
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                            <div className="text-slate-800">
                              {vi.avgSuccessRate !== null ? `${vi.avgSuccessRate}%` : `评 ${vi.vendor.stability_score}/5`}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              均 {formatPrice(vi.avgConvertedPrice, displayCurrency)}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <select
                              disabled={!permissions.canEditSupplyPricing}
                              title={
                                permissions.canEditSupplyPricing
                                  ? '切换平台引入状态'
                                  : '当前角色为只读视角，仅管理员/供应链调研可修改引入状态'
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-brand-500 disabled:bg-slate-50 disabled:text-slate-400"
                              value={vi.vendor.status}
                              onChange={(e) =>
                                void quickChangeVendorStatus(
                                  vi.vendor.id,
                                  e.target.value as VendorStatus,
                                )
                              }
                            >
                              {(Object.keys(VENDOR_STATUS_LABEL) as VendorStatus[]).map((s) => (
                                <option key={s} value={s}>
                                  {VENDOR_STATUS_LABEL[s]}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
      </div>

      <VendorFormModal
        open={vendorFormOpen}
        vendor={editingVendor}
        onClose={() => setVendorFormOpen(false)}
        onSaved={(saved) => {
          if (!editingVendor) setCapVendor(saved);
        }}
      />

      <CapabilityMatrixModal
        open={Boolean(capVendor)}
        vendor={capVendor}
        onClose={() => setCapVendor(null)}
      />

      <VendorDetailModal
        open={Boolean(detailInsight)}
        insight={detailInsight}
        onClose={() => setDetailVendorId(null)}
        onEdit={() => {
          if (!detailInsight) return;
          setEditingVendor(detailInsight.vendor);
          setVendorFormOpen(true);
        }}
        onConfigCapabilities={() => {
          if (!detailInsight) return;
          setCapVendor(detailInsight.vendor);
        }}
        onAddTest={() => {
          if (!detailInsight) return;
          setTestModal({
            open: true,
            vendorId: detailInsight.vendor.id,
            catId: selectedCatId || undefined,
          });
        }}
      />

      <TestLogModal
        open={testModal.open}
        testRow={null}
        defaultVendorId={testModal.vendorId}
        defaultCategoryId={testModal.catId}
        onClose={() => setTestModal({ open: false })}
      />
    </div>
  );
}
