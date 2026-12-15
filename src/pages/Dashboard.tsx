import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import CurrencyBar from '../components/CurrencyBar';
import EChart from '../components/EChart';
import { useData } from '../lib/store';
import {
  CATEGORY_SUPPLY_LABEL,
  CATEGORY_SUPPLY_STYLE,
  buildCategoryInsights,
  buildExecutiveSummary,
  buildVendorInsights,
  convertPrice,
  formatPrice,
  isCapabilityUsable,
} from '../lib/intelligence';
import {
  CURRENCY_SYMBOL,
  RANGE_LABEL,
  REGION_LABEL,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUS_STYLE,
  type TimeRange,
  type VendorStatus,
} from '../lib/types';

const RANGES: TimeRange[] = ['all', '30d', '7d', 'today'];

const VOLUMES = [
  { k: 100, label: '10万次/月' },
  { k: 500, label: '50万次/月' },
  { k: 1000, label: '100万次/月' },
  { k: 3000, label: '300万次/月' },
];

const PALETTE = [
  '#2563eb',
  '#f97316',
  '#10b981',
  '#8b5cf6',
  '#ef4444',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#475569',
  '#92400e',
];

const STATUS_DOT_COLOR: Record<VendorStatus, string> = {
  integrated: '#10b981',
  recommended: '#2563eb',
  testing: '#8b5cf6',
  researching: '#0ea5e9',
  backup: '#64748b',
  rejected: '#f43f5e',
};

function categoryColor(index: number): string {
  if (index < PALETTE.length) return PALETTE[index];
  const hue = Math.round((index * 137.508) % 360);
  const light = index % 2 === 0 ? 48 : 60;
  return `hsl(${hue} 66% ${light}%)`;
}

function rangeStart(range: TimeRange): Date | null {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === 'today') return start;
  if (range === '7d') {
    start.setDate(start.getDate() - 6);
    return start;
  }
  if (range === '30d') {
    start.setDate(start.getDate() - 29);
    return start;
  }
  return null;
}

function formatMoney(amount: number, currency: 'USD' | 'CNY'): string {
  return `${CURRENCY_SYMBOL[currency]}${Math.round(amount).toLocaleString('zh-CN')}`;
}

export default function Dashboard() {
  const {
    records,
    categories,
    vendors,
    capabilities,
    tests,
    displayCurrency,
    usdToCny,
    loading,
  } = useData();
  const [range, setRange] = useState<TimeRange>('all');
  const [monthlyK, setMonthlyK] = useState<number>(500);

  const activeVendors = useMemo(
    () => vendors.filter((v) => !v.is_archived && v.status !== 'rejected'),
    [vendors],
  );

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.is_deleted ? `${c.name}（已停用）` : c.name);
    return map;
  }, [categories]);

  const colorById = useMemo(() => {
    const ordered = [...categories].sort(
      (a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
    );
    const map = new Map<string, string>();
    ordered.forEach((c, i) => map.set(c.id, categoryColor(i)));
    return map;
  }, [categories]);

  const scoped = useMemo(() => {
    const start = rangeStart(range);
    if (!start) return records;
    const startStr = [
      start.getFullYear(),
      String(start.getMonth() + 1).padStart(2, '0'),
      String(start.getDate()).padStart(2, '0'),
    ].join('-');
    return records.filter((r) => r.record_date >= startStr);
  }, [records, range]);

  const todayStr = useMemo(() => {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  }, []);

  const todayCount = useMemo(
    () => records.filter((r) => r.record_date === todayStr).length,
    [records, todayStr],
  );

  const categoryInsights = useMemo(
    () =>
      buildCategoryInsights(
        categories,
        scoped,
        activeVendors,
        capabilities,
        displayCurrency,
        usdToCny,
      ),
    [categories, scoped, activeVendors, capabilities, displayCurrency, usdToCny],
  );

  const vendorInsights = useMemo(
    () =>
      buildVendorInsights(
        activeVendors,
        capabilities,
        tests,
        scoped,
        displayCurrency,
        usdToCny,
      ).sort((a, b) => b.score.total - a.score.total || b.coveredTotalDemands - a.coveredTotalDemands),
    [activeVendors, capabilities, tests, scoped, displayCurrency, usdToCny],
  );

  const exec = useMemo(
    () => buildExecutiveSummary(categoryInsights, vendorInsights, scoped),
    [categoryInsights, vendorInsights, scoped],
  );

  // 按需求数量降序排列的分类列表（领导汇报最直观的顺序）
  const categoriesByDemand = useMemo(
    () =>
      [...categoryInsights]
        .filter((c) => !c.category.is_deleted || c.totalDemands > 0)
        .sort((a, b) => b.totalDemands - a.totalDemands || b.urgencyScore - a.urgencyScore),
    [categoryInsights],
  );

  const distribution = useMemo(
    () =>
      categoriesByDemand
        .filter((c) => c.totalDemands > 0)
        .map((c) => ({
          id: c.category.id,
          name: categoryName.get(c.category.id) ?? c.category.name,
          count: c.totalDemands,
          color: colorById.get(c.category.id) ?? '#94a3b8',
          supplyState: c.supplyState,
          lowestPrice: c.lowestPrice,
          vendorCount: c.usableCapabilities.length,
          topVendor: c.topChoice?.vendor.name ?? '暂无上游',
        })),
    [categoriesByDemand, categoryName, colorById],
  );

  // 图 1：需求类型占比环形图
  const pieOption = useMemo(
    () => ({
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${p.name}<br/>客户需求：${p.value} 条（${p.percent}%）`,
      },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 0,
        top: 'middle',
        height: '88%',
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#475569', fontSize: 12 },
        formatter: (name: string) => {
          const hit = distribution.find((d) => d.name === name);
          if (!hit) return name;
          const pct = scoped.length ? ((hit.count / scoped.length) * 100).toFixed(1) : '0.0';
          return `${name}  ${hit.count} (${pct}%)`;
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['33%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
          label: { show: false },
          emphasis: {
            label: {
              show: true,
              fontSize: 13,
              fontWeight: 'bold',
              formatter: '{b}\n{c} 条 ({d}%)',
            },
          },
          data: distribution.map((d) => ({
            name: d.name,
            value: d.count,
            itemStyle: { color: d.color },
          })),
        },
      ],
    }),
    [distribution, scoped.length],
  );

  // 图 2：需求排名 × 供应状态横向柱状图（一眼看清量最大且市场有没有解、多少钱）
  const demandSupplyBarOption = useMemo(() => {
    const ordered = [...distribution].reverse();
    const stateColor = (s: string) => {
      if (s === 'integrated') return '#10b981';
      if (s === 'recommended') return '#2563eb';
      if (s === 'candidate') return '#f59e0b';
      return '#e11d48';
    };
    return {
      grid: { left: 8, right: 118, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { dataIndex: number }[]) => {
          const d = ordered[params[0].dataIndex];
          if (!d) return '';
          return `<strong>${d.name}</strong><br/>需求量：${d.count} 条<br/>上游支持：${d.vendorCount} 家（首选：${d.topVendor}）<br/>最低千次价：${formatPrice(d.lowestPrice, displayCurrency)}`;
        },
      },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'category',
        data: ordered.map((d) => d.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#334155', width: 120, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 22,
          data: ordered.map((d) => ({
            value: d.count,
            itemStyle: {
              color: stateColor(d.supplyState),
              borderRadius: [0, 4, 4, 0],
            },
          })),
          label: {
            show: true,
            position: 'right',
            fontSize: 11,
            color: '#475569',
            formatter: (p: { dataIndex: number }) => {
              const d = ordered[p.dataIndex];
              if (!d) return '';
              if (d.vendorCount === 0) return `${d.count}条 · {gap|供应空白}`;
              return `${d.count}条 · ${formatPrice(d.lowestPrice, displayCurrency)}起`;
            },
            rich: {
              gap: { color: '#e11d48', fontWeight: 'bold' },
            },
          },
        },
      ],
    };
  }, [distribution, displayCurrency]);

  // 图 3：上游平台「价格 × 成功率」性价比象限散点图（按平台聚合平均价与平均成功率）
  const vendorScatterOption = useMemo(() => {
    const sym = CURRENCY_SYMBOL[displayCurrency];
    const points = vendorInsights
      .filter((v) => v.avgConvertedPrice !== null && v.avgSuccessRate !== null)
      .map((v) => ({
        name: v.vendor.name,
        value: [
          Number(v.avgConvertedPrice!.toFixed(2)),
          Number(v.avgSuccessRate!.toFixed(1)),
          v.coveredTotalDemands,
          v.avgLatencySec,
          v.score.total,
        ],
        itemStyle: { color: STATUS_DOT_COLOR[v.vendor.status] },
      }));

    return {
      grid: { left: 14, right: 24, top: 24, bottom: 28, containLabel: true },
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: [number, number, number, number | null, number] }) =>
          `<strong>${p.name}</strong><br/>平均千次价：${sym}${p.value[0]}<br/>平均成功率：${p.value[1]}%<br/>平均耗时：${p.value[3] !== null ? `${p.value[3]}s` : '—'}<br/>覆盖需求：${p.value[2]} 条 · 综合分 ${p.value[4]}`,
      },
      xAxis: {
        type: 'value',
        name: `均千次价 (${sym})`,
        nameLocation: 'middle',
        nameGap: 22,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLabel: { color: '#64748b' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'value',
        name: '实测成功率 (%)',
        min: (v: { min: number }) => Math.max(75, Math.floor((v.min - 3) / 5) * 5),
        max: 100,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLabel: { color: '#64748b', formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => 16 + Math.min(20, (val[2] ?? 0) * 0.7),
          data: points,
          label: {
            show: true,
            position: 'top',
            formatter: '{b}',
            fontSize: 11,
            fontWeight: 'bold',
            color: '#1e293b',
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#94a3b8', type: 'dashed' },
            data: [{ yAxis: 92, name: '92% 推荐线' }],
          },
        },
      ],
    };
  }, [vendorInsights, displayCurrency]);

  // 图 4：月度真实账单成本对比（最优智能组合方案 vs 各单一平台）
  const monthlyCostCompare = useMemo(() => {
    const rows: { name: string; monthlyCost: number; effectivePer1k: number; isCombo?: boolean }[] = [];

    if (exec.optimalComboEffectivePer1k !== null) {
      rows.push({
        name: '推荐最优组合路由',
        effectivePer1k: exec.optimalComboEffectivePer1k,
        monthlyCost: exec.optimalComboEffectivePer1k * monthlyK,
        isCombo: true,
      });
    }

    for (const vi of vendorInsights) {
      const prices: number[] = [];
      const rates: number[] = [];
      for (const cap of vi.usableCapabilities) {
        if (!isCapabilityUsable(cap.support_level)) continue;
        const p = convertPrice(cap.price_per_1k, cap.currency, displayCurrency, usdToCny);
        if (p !== null) prices.push(p);
        if (cap.success_rate !== null) rates.push(cap.success_rate);
      }
      if (prices.length === 0) continue;
      const avgP = prices.reduce((a, b) => a + b, 0) / prices.length;
      const avgR =
        rates.length > 0
          ? rates.reduce((a, b) => a + b, 0) / rates.length
          : Math.min(96, vi.vendor.stability_score * 18 + 6);
      const eff = avgP / Math.max(0.5, avgR / 100);
      rows.push({
        name: vi.vendor.name,
        effectivePer1k: eff,
        monthlyCost: eff * monthlyK,
      });
    }

    return rows.sort((a, b) => a.monthlyCost - b.monthlyCost);
  }, [exec.optimalComboEffectivePer1k, vendorInsights, displayCurrency, usdToCny, monthlyK]);

  const costBarOption = useMemo(() => {
    const ordered = [...monthlyCostCompare].reverse();
    const sym = CURRENCY_SYMBOL[displayCurrency];
    return {
      grid: { left: 8, right: 78, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { dataIndex: number }[]) => {
          const item = ordered[params[0].dataIndex];
          if (!item) return '';
          return `<strong>${item.name}</strong><br/>有效成功千次价：${formatPrice(item.effectivePer1k, displayCurrency)}<br/>预估月账单：${formatMoney(item.monthlyCost, displayCurrency)}`;
        },
      },
      xAxis: {
        type: 'value',
        axisLabel: { color: '#94a3b8', formatter: `${sym}{value}` },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'category',
        data: ordered.map((r) => r.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: {
          color: '#334155',
          width: 120,
          overflow: 'truncate',
          fontWeight: (val: string) => (val === '推荐最优组合路由' ? 'bold' : 'normal'),
        },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 22,
          data: ordered.map((r) => ({
            value: Math.round(r.monthlyCost),
            itemStyle: {
              color: r.isCombo ? '#10b981' : '#3b82f6',
              borderRadius: [0, 4, 4, 0],
            },
          })),
          label: {
            show: true,
            position: 'right',
            fontSize: 11,
            color: '#334155',
            formatter: (p: { value: number; dataIndex: number }) => {
              const isCombo = ordered[p.dataIndex]?.isCombo;
              const txt = `${sym}${p.value.toLocaleString('zh-CN')}`;
              return isCombo ? `{best|${txt}}` : txt;
            },
            rich: {
              best: { color: '#059669', fontWeight: 'bold' },
            },
          },
        },
      ],
    };
  }, [monthlyCostCompare, displayCurrency]);

  // 图 5：平台四维引入价值分堆叠图
  const rankingBarOption = useMemo(() => {
    const top = [...vendorInsights].slice(0, 7).reverse();
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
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
        axisLabel: { color: '#334155', width: 115, overflow: 'truncate' },
      },
      series: [
        {
          name: '需求匹配 (40)',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 20,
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
  }, [vendorInsights]);

  const annualSavings =
    exec.optimalComboEffectivePer1k !== null && exec.highBenchmarkEffectivePer1k !== null
      ? Math.max(0, (exec.highBenchmarkEffectivePer1k - exec.optimalComboEffectivePer1k) * monthlyK * 12)
      : 0;

  return (
    <div className="space-y-6">
      {/* 顶部标题与汇报维度切换 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">验证码供应链决策分析</h1>
          <p className="mt-1 text-sm text-slate-500">
            实时聚合公司真实客户需求与上游市场行情，直接输出能力覆盖、成本测算与平台引入建议
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  range === r
                    ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {RANGE_LABEL[r]}
              </button>
            ))}
          </div>
          <CurrencyBar />
        </div>
      </div>

      {/* 核心决策结论卡（给领导 3 秒看懂结论） */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 p-5 text-white shadow-md ring-1 ring-slate-800 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              核心选型结论摘要 · EXECUTIVE SUMMARY
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">成本测算口径：</span>
            {VOLUMES.map((v) => (
              <button
                key={v.k}
                type="button"
                onClick={() => setMonthlyK(v.k)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  monthlyK === v.k
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-xl bg-slate-800/60 p-4 ring-1 ring-white/10">
            <div>
              <div className="text-xs font-medium text-blue-300">01 · 需求覆盖与缺口诊断</div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-emerald-400">
                  {exec.solvablePct}%
                </span>
                <span className="text-xs text-slate-300">
                  需求可由成熟上游直接解决（{exec.solvableDemands}/{exec.totalDemands} 条）
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                前三大需求
                {exec.top3Categories.length > 0 && (
                  <>
                    （{exec.top3Categories.map((c) => c.category.name).join('、')}）合计占比{' '}
                    <strong className="text-white">{exec.top3SharePct}%</strong>
                  </>
                )}
                。
              </p>
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-xs">
              {exec.gapCategories.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                  <span>供应空白：</span>
                  {exec.gapCategories.map((g) => (
                    <span
                      key={g.category.id}
                      className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-medium text-rose-300 ring-1 ring-rose-400/30"
                    >
                      {g.category.name} ({g.totalDemands}条)
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-emerald-300">全部需求类型均已有上游候选方案</span>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl bg-slate-800/60 p-4 ring-1 ring-white/10">
            <div className="text-xs font-medium text-blue-300">02 · 推荐引入组合策略</div>
            <div className="mt-2.5 space-y-2.5">
              {exec.primaryPick && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      主力首选
                    </span>
                    <strong className="truncate text-sm text-white">
                      {exec.primaryPick.vendor.name}
                    </strong>
                  </div>
                  <span className="shrink-0 tabular-nums text-slate-300">
                    覆 {exec.primaryPick.totalDemandCoveragePct}% · 稳{' '}
                    {exec.primaryPick.avgSuccessRate ?? '—'}%
                  </span>
                </div>
              )}
              {exec.costSaverPick && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 rounded bg-blue-500/25 px-1.5 py-0.5 text-[11px] font-semibold text-blue-200">
                      降本主力
                    </span>
                    <strong className="truncate text-sm text-white">
                      {exec.costSaverPick.vendor.name}
                    </strong>
                  </div>
                  <span className="shrink-0 tabular-nums text-slate-300">
                    {formatPrice(exec.costSaverPick.avgConvertedPrice, displayCurrency)}/千次 · 覆{' '}
                    {exec.costSaverPick.totalDemandCoveragePct}%
                  </span>
                </div>
              )}
              {exec.backupPick && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                      兜底灾备
                    </span>
                    <strong className="truncate text-sm text-white">
                      {exec.backupPick.vendor.name}
                    </strong>
                  </div>
                  <span className="shrink-0 tabular-nums text-slate-300">
                    覆盖 {exec.backupPick.usableCapabilities.length} 类长尾异形
                  </span>
                </div>
              )}
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
              按验证码类型分流路由，兼顾高稳定性与最低成本
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl bg-slate-800/60 p-4 ring-1 ring-white/10">
            <div>
              <div className="text-xs font-medium text-blue-300">03 · 组合路由成本收益</div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-emerald-400">
                  {formatPrice(exec.optimalComboEffectivePer1k, displayCurrency)}
                </span>
                <span className="text-xs text-slate-300">/ 千次有效成功（加权）</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-medium text-emerald-300">
                  较单一高价省 {exec.savingsPctVsHigh}%
                </span>
                <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-slate-200">
                  较市场均价省 {exec.savingsPctVsAvg}%
                </span>
              </div>
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-xs text-slate-300">
              按 <strong className="text-white">{(monthlyK / 10).toFixed(0)}万次/月</strong>{' '}
              规模测算，年化预计节省{' '}
              <strong className="text-sm font-bold text-emerald-400">
                {formatMoney(annualSavings, displayCurrency)}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 5 张经营核心指标卡 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="card p-4">
          <div className="text-xs text-slate-500">客户真实需求总量</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
            {loading ? 0 : exec.totalDemands}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            待攻克 {exec.unmetDemands} 条 · 今日 +{todayCount}
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs text-slate-500">上游可解需求占比</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600">
            {exec.solvablePct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {exec.solvableDemands}/{exec.totalDemands} 条已有成熟上游
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs text-slate-500">市场供应空白缺口</div>
          <div
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              exec.gapCategories.length > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {exec.gapCategories.length} 类
          </div>
          <div className="mt-1 truncate text-[11px] text-slate-400">
            {exec.gapCategories.length > 0
              ? exec.gapCategories.map((g) => g.category.name).join('、')
              : '全品类均有上游候选'}
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs text-slate-500">组合加权千次有效价</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-brand-600">
            {formatPrice(exec.optimalComboEffectivePer1k, displayCurrency)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-600">
            较市场均价省 {exec.savingsPctVsAvg}%
          </div>
        </div>

        <div className="card p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500">首选方案加权稳定性</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {exec.recommendedAvgSuccessRate !== null
                ? `${exec.recommendedAvgSuccessRate}%`
                : '—'}
            </span>
            {exec.recommendedAvgLatency !== null && (
              <span className="text-xs text-slate-400">均 {exec.recommendedAvgLatency}s</span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            已调研 {activeVendors.length} 家主流上游
          </div>
        </div>
      </div>

      {/* 图表组 A：需求结构 × 供应能力全景 */}
      {distribution.length > 0 && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <section className="card p-5">
            <div className="mb-1 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">公司验证码需求结构占比</h2>
                <p className="text-xs text-slate-400">
                  前 3 大高频类型占总需求 {exec.top3SharePct}%（{RANGE_LABEL[range]}）
                </p>
              </div>
              <Link to="/records" className="text-xs font-medium text-brand-600 hover:underline">
                需求台账 →
              </Link>
            </div>
            <EChart option={pieOption} height={Math.max(300, distribution.length * 34)} />
          </section>

          <section className="card p-5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">需求量排名 × 上游供给与最低价</h2>
                <p className="text-xs text-slate-400">
                  蓝=有推荐上游 · 橙=有候选 · 红=供应空白（柱尾显示最低千次价）
                </p>
              </div>
            </div>
            <EChart option={demandSupplyBarOption} height={Math.max(300, distribution.length * 34)} />
          </section>
        </div>
      )}

      {/* 图表组 B：价格×成功率性价比矩阵 + 月度真实成本对比 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">上游平台「价格 × 成功率」性价比象限</h2>
              <p className="text-xs text-slate-400">
                越靠左上角性价比越高（气泡越大代表覆盖公司需求越多）
              </p>
            </div>
            <Link to="/sourcing" className="text-xs font-medium text-brand-600 hover:underline">
              细分类型比价 →
            </Link>
          </div>
          <EChart option={vendorScatterOption} height={320} />
        </section>

        <section className="card p-5">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                月度真实成本对比（按 {(monthlyK / 10).toFixed(0)} 万次/月）
              </h2>
              <p className="text-xs text-slate-400">
                含失败重试损耗的有效成本；绿色为按需求最优组合路由方案
              </p>
            </div>
          </div>
          <EChart
            option={costBarOption}
            height={Math.max(320, monthlyCostCompare.length * 38)}
          />
        </section>
      </div>

      {/* 板块五：上游平台综合推荐排行（直接回答：哪些平台值得引入） */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              上游平台综合评估与引入推荐排行
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              按「公司需求匹配 40% + 稳定性实测 25% + 成本性价比 20% + 接入体验 15%」实时打分，明确给出引入建议
            </p>
          </div>
          <Link to="/vendors" className="text-xs font-medium text-brand-600 hover:underline">
            查看完整平台档案 →
          </Link>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
          <div className="p-5 xl:col-span-4">
            <div className="mb-2 text-xs font-medium text-slate-500">综合引入价值分拆解（满分 100）</div>
            <EChart
              option={rankingBarOption}
              height={Math.max(280, Math.min(7, vendorInsights.length) * 42 + 36)}
            />
          </div>

          <div className="overflow-x-auto xl:col-span-8">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="w-12 px-4 py-3 text-center font-medium">排名</th>
                  <th className="px-3 py-3 font-medium">平台与区域</th>
                  <th className="px-3 py-3 font-medium">推荐结论</th>
                  <th className="px-3 py-3 font-medium">综合分</th>
                  <th className="px-3 py-3 font-medium">需求覆盖</th>
                  <th className="px-3 py-3 font-medium">均价 / 成功率 / 耗时</th>
                  <th className="px-4 py-3 font-medium">管理层决策摘要</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendorInsights.map((vi, idx) => (
                  <tr key={vi.vendor.id} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          idx === 0
                            ? 'bg-brand-600 text-white'
                            : idx === 1
                              ? 'bg-brand-100 text-brand-700'
                              : idx === 2
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="text-sm font-semibold text-slate-900">{vi.vendor.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {REGION_LABEL[vi.vendor.region]} · 支持 {vi.usableCapabilities.length} 类
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${VENDOR_STATUS_STYLE[vi.vendor.status]}`}
                      >
                        {VENDOR_STATUS_LABEL[vi.vendor.status]}
                      </span>
                      <div className="mt-1 text-[10px] font-medium text-brand-700">
                        {vi.actionHint}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="text-base font-bold tabular-nums text-brand-600">
                        {vi.score.total}
                      </span>
                      <span className="text-[10px] text-slate-400">/100</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <div className="font-semibold text-slate-900">{vi.totalDemandCoveragePct}%</div>
                      <div className="text-[11px] text-slate-400">
                        命中 {vi.coveredTotalDemands} 条需求
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <div className="font-medium text-slate-900">
                        {formatPrice(vi.avgConvertedPrice, displayCurrency)}/千次
                      </div>
                      <div className="text-[11px] text-slate-500">
                        稳 {vi.avgSuccessRate !== null ? `${vi.avgSuccessRate}%` : '—'} ·{' '}
                        {vi.avgLatencySec !== null ? `${vi.avgLatencySec}s` : '—'}
                      </div>
                    </td>
                    <td className="max-w-[260px] px-4 py-3 leading-relaxed text-slate-600">
                      {vi.vendor.summary || vi.vendor.pros || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 板块六：一类一策 · 按验证码类型的选型落地总表 */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              分品类选型落地方案矩阵（一类一策）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              按公司真实需求量从高到低排列，明确每一类验证码的首选上游、备选上游、市场底价与稳定性表现
            </p>
          </div>
          <Link to="/sourcing" className="text-xs font-medium text-brand-600 hover:underline">
            展开全量比价明细 →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">验证码类型</th>
                <th className="px-3 py-3 font-medium">需求量（占比）</th>
                <th className="px-3 py-3 font-medium">供给状态</th>
                <th className="px-3 py-3 font-medium">推荐首选平台</th>
                <th className="px-3 py-3 font-medium">备选切换平台</th>
                <th className="px-3 py-3 font-medium">最低千次价</th>
                <th className="px-3 py-3 font-medium">最高成功率 / 最快耗时</th>
                <th className="px-4 py-3 font-medium">选型落地建议</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categoriesByDemand.map((item) => {
                const share = scoped.length
                  ? ((item.totalDemands / scoped.length) * 100).toFixed(1)
                  : '0.0';
                const top1 = item.usableCapabilities[0];
                const top2 = item.usableCapabilities[1];
                let advice = '已有成熟上游，可直接测试对接';
                if (item.supplyState === 'gap') {
                  advice = '通用打码市场空白，建议业务侧评估交互/半自动或专项定制';
                } else if (item.bestSuccessRate !== null && item.bestSuccessRate < 86) {
                  advice = '高难度验证，建议先小流量压测并配合代理/指纹策略';
                } else if (item.lowestPriceVendor && top1 && item.lowestPriceVendor.id !== top1.vendor.id) {
                  advice = `主走 ${top1.vendor.name} 保稳定，大流量分流 ${item.lowestPriceVendor.name} 降本`;
                } else if (top1 && top2) {
                  advice = `首选 ${top1.vendor.name}，配置 ${top2.vendor.name} 作为故障备切`;
                }

                return (
                  <tr key={item.category.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                      <Link
                        to={`/sourcing?category=${item.category.id}`}
                        className="hover:text-brand-600 hover:underline"
                      >
                        {item.category.name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <span className="font-semibold text-slate-900">{item.totalDemands} 条</span>
                      <span className="ml-1 text-slate-400">({share}%)</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${CATEGORY_SUPPLY_STYLE[item.supplyState]}`}
                      >
                        {CATEGORY_SUPPLY_LABEL[item.supplyState]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-medium text-brand-700">
                      {top1 ? (
                        <>
                          {top1.vendor.name}
                          <span className="ml-1 text-[10px] text-slate-400">
                            {formatPrice(top1.convertedPrice, displayCurrency)}
                          </span>
                        </>
                      ) : (
                        <span className="text-rose-600">暂无上游</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                      {top2 ? (
                        <>
                          {top2.vendor.name}
                          <span className="ml-1 text-[10px] text-slate-400">
                            {formatPrice(top2.convertedPrice, displayCurrency)}
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-emerald-700">
                      {formatPrice(item.lowestPrice, displayCurrency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-slate-700">
                      {item.bestSuccessRate !== null ? `${item.bestSuccessRate}%` : '—'}
                      <span className="mx-1 text-slate-300">/</span>
                      {item.fastestLatency !== null ? `${item.fastestLatency}s` : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{advice}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
