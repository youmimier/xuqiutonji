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
  PRESS_AND_HOLD_EXCLUDED,
  VERIFIED_AUDIT_DATE,
  VERIFIED_RISK_ALERTS,
  loadManualVerifiedSet,
  saveManualVerifiedSet,
} from '../lib/marketBaseline';
import {
  CURRENCY_SYMBOL,
  RANGE_LABEL,
  REGION_LABEL,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUS_STYLE,
  type TimeRange,
  type VendorCapability,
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
  const [showExcluded, setShowExcluded] = useState(false);
  const [onlyWithDemand, setOnlyWithDemand] = useState(true);
  const [manualVerified, setManualVerified] = useState<Set<string>>(() => loadManualVerifiedSet());

  function toggleManualVerify(vendorId: string) {
    setManualVerified((prev) => {
      const next = new Set(prev);
      if (next.has(vendorId)) next.delete(vendorId);
      else next.add(vendorId);
      saveManualVerifiedSet(next);
      return next;
    });
  }

  function safeUrl(raw?: string): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/https?:\/\/[^\s（()）;；]+/);
    if (match) return match[0];
    if (trimmed.includes('.')) return `https://${trimmed}`;
    return null;
  }

  const activeVendors = useMemo(
    () => vendors.filter((v) => !v.is_archived && v.status !== 'rejected'),
    [vendors],
  );

  const generalVendors = useMemo(
    () => activeVendors.filter((v) => v.batch !== '长按专项'),
    [activeVendors],
  );
  const pxSpecialVendors = useMemo(
    () => activeVendors.filter((v) => v.batch === '长按专项'),
    [activeVendors],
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

  const generalVendorInsights = useMemo(
    () => vendorInsights.filter((v) => v.vendor.batch !== '长按专项'),
    [vendorInsights],
  );

  const exec = useMemo(
    () => buildExecutiveSummary(categoryInsights, vendorInsights, scoped),
    [categoryInsights, vendorInsights, scoped],
  );

  const categoriesByDemand = useMemo(
    () =>
      [...categoryInsights]
        .filter((c) => !c.category.is_deleted || c.totalDemands > 0)
        .sort((a, b) => b.totalDemands - a.totalDemands || b.urgencyScore - a.urgencyScore),
    [categoryInsights],
  );

  const demandedCategoryCount = useMemo(
    () => categoriesByDemand.filter((c) => c.totalDemands > 0).length,
    [categoriesByDemand],
  );

  const displayedCategories = useMemo(() => {
    if (onlyWithDemand && demandedCategoryCount > 0) {
      return categoriesByDemand.filter((c) => c.totalDemands > 0);
    }
    return categoriesByDemand;
  }, [categoriesByDemand, onlyWithDemand, demandedCategoryCount]);

  function exportReportCsv() {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = [
      '验证码类型',
      '需求数量',
      '需求占比',
      '明确支持平台数',
      '推荐首选平台',
      '备选/降本平台',
      `最低官方千次价(${displayCurrency})`,
      '官网成功率口径',
      '官网耗时口径',
    ];
    const rows = displayedCategories.map((item) => {
      const share = scoped.length ? `${((item.totalDemands / scoped.length) * 100).toFixed(1)}%` : '0.0%';
      const confirmed = item.usableCapabilities.filter(
        (u) => u.capability.support_level === 'strong' || u.capability.support_level === 'supported',
      );
      const top1 = confirmed[0] ?? item.usableCapabilities[0];
      const top2 = confirmed[1] ?? item.usableCapabilities[1];
      return [
        item.category.name,
        item.totalDemands,
        share,
        confirmed.length,
        top1 ? `${top1.vendor.name} (${formatPrice(top1.convertedPrice, displayCurrency)})` : '暂无上游',
        top2 ? `${top2.vendor.name} (${formatPrice(top2.convertedPrice, displayCurrency)})` : '—',
        formatPrice(item.lowestPrice, displayCurrency),
        item.bestSuccessRate !== null ? `官网宣称 ${item.bestSuccessRate}%` : '未公开',
        item.fastestLatency !== null ? `${item.fastestLatency}s` : '未公开',
      ];
    });
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `验证码供应链选型汇报_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const capLookup = useMemo(() => {
    const map = new Map<string, VendorCapability>();
    for (const c of capabilities) map.set(`${c.vendor_id}:${c.category_id}`, c);
    return map;
  }, [capabilities]);

  const distribution = useMemo(
    () =>
      categoriesByDemand
        .filter((c) => c.totalDemands > 0)
        .map((c) => {
          const confirmed = c.usableCapabilities.filter(
            (u) => u.capability.support_level === 'strong' || u.capability.support_level === 'supported',
          );
          return {
            id: c.category.id,
            name: categoryName.get(c.category.id) ?? c.category.name,
            count: c.totalDemands,
            color: colorById.get(c.category.id) ?? '#94a3b8',
            hasConfirmed: confirmed.length > 0,
            confirmedCount: confirmed.length,
            vendorCount: c.usableCapabilities.length,
            lowestPrice: c.lowestPrice,
            topVendor: c.topChoice?.vendor.name ?? '暂无上游',
          };
        }),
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

  // 图 2：需求排名 × 核验支持状态与最低官方价
  const demandSupplyBarOption = useMemo(() => {
    const ordered = [...distribution].reverse();
    return {
      grid: { left: 8, right: 128, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { dataIndex: number }[]) => {
          const d = ordered[params[0].dataIndex];
          if (!d) return '';
          return `<strong>${d.name}</strong><br/>需求量：${d.count} 条<br/>明确支持平台：${d.confirmedCount} 家（含待实测共 ${d.vendorCount} 家）<br/>最低官方千次价：${formatPrice(d.lowestPrice, displayCurrency)}`;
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
              color: d.hasConfirmed ? '#2563eb' : d.vendorCount > 0 ? '#f59e0b' : '#e11d48',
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
              if (!d.hasConfirmed) return `${d.count}条 · {beta|仅部分/需实测}`;
              return `${d.count}条 · ${formatPrice(d.lowestPrice, displayCurrency)}起`;
            },
            rich: {
              gap: { color: '#e11d48', fontWeight: 'bold' },
              beta: { color: '#d97706', fontWeight: 'bold' },
            },
          },
        },
      ],
    };
  }, [distribution, displayCurrency]);

  // 图 3：月度官方公开价账单对比（仅使用官方真实标价，绝不对未公开成功率造假折算）
  const monthlyCostCompare = useMemo(() => {
    const rows: {
      name: string;
      monthlyCost: number;
      pricePer1k: number;
      isCombo?: boolean;
      tag: string;
    }[] = [];

    if (exec.optimalComboEffectivePer1k !== null) {
      rows.push({
        name: '推荐最优组合路由',
        pricePer1k: exec.optimalComboEffectivePer1k,
        monthlyCost: exec.optimalComboEffectivePer1k * monthlyK,
        isCombo: true,
        tag: '按需求加权组合',
      });
    }

    for (const vi of generalVendorInsights) {
      const prices: number[] = [];
      for (const cap of vi.usableCapabilities) {
        if (!isCapabilityUsable(cap.support_level)) continue;
        const p = convertPrice(cap.price_per_1k, cap.currency, displayCurrency, usdToCny);
        if (p !== null) prices.push(p);
      }
      if (prices.length === 0) continue;
      const avgP = prices.reduce((a, b) => a + b, 0) / prices.length;
      rows.push({
        name: vi.vendor.name,
        pricePer1k: avgP,
        monthlyCost: avgP * monthlyK,
        tag: vi.vendor.region === 'domestic' ? '仅坐标' : 'Token',
      });
    }

    return rows.sort((a, b) => a.monthlyCost - b.monthlyCost);
  }, [exec.optimalComboEffectivePer1k, generalVendorInsights, displayCurrency, usdToCny, monthlyK]);

  const costBarOption = useMemo(() => {
    const ordered = [...monthlyCostCompare].reverse();
    const sym = CURRENCY_SYMBOL[displayCurrency];
    return {
      grid: { left: 8, right: 82, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { dataIndex: number }[]) => {
          const item = ordered[params[0].dataIndex];
          if (!item) return '';
          return `<strong>${item.name}</strong>（${item.tag}）<br/>官方均千次价：${formatPrice(item.pricePer1k, displayCurrency)}<br/>预估月账单：${formatMoney(item.monthlyCost, displayCurrency)}<br/><span style="color:#94a3b8;font-size:11px">按官方公开价测算（未含失败重试）</span>`;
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
          barMaxWidth: 20,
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

  // 图 4：10 家通用平台四维综合评分拆解
  const rankingBarOption = useMemo(() => {
    const top = [...generalVendorInsights].slice(0, 10).reverse();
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
          barMaxWidth: 18,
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
  }, [generalVendorInsights]);

  const annualSavings =
    exec.optimalComboEffectivePer1k !== null && exec.highBenchmarkEffectivePer1k !== null
      ? Math.max(0, (exec.highBenchmarkEffectivePer1k - exec.optimalComboEffectivePer1k) * monthlyK * 12)
      : 0;

  return (
    <div className="space-y-6">
      {/* 顶部标题与汇报维度切换 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">验证码供应链决策分析</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-600/20">
              文档核查 · {VERIFIED_AUDIT_DATE}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-300/60">
              人工已复核 {activeVendors.filter((v) => manualVerified.has(v.id)).length}/{activeVendors.length} 家
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            基于公司实时需求与 {activeVendors.length} 家平台官方文档逐家核验（{generalVendors.length} 家通用 +{' '}
            {pxSpecialVendors.length} 家专门长按）；每家均附官网原链，点击即可逐条复核真伪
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
          <button
            type="button"
            onClick={exportReportCsv}
            className="btn-ghost px-2.5 py-1.5 text-xs"
            title="导出当前分品类需求与上游选型汇报 CSV（可直接用 Excel 打开）"
          >
            导出汇报 CSV
          </button>
        </div>
      </div>

      {/* 核心决策结论卡（基于 2026-12-16 逐家文档核验硬结论） */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 p-5 text-white shadow-md ring-1 ring-slate-800 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              核心选型硬结论 · 核查日期 {VERIFIED_AUDIT_DATE}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">官方价测算口径：</span>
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
          {/* 01 覆盖与核验边界 */}
          <div className="flex flex-col justify-between rounded-xl bg-slate-800/60 p-4 ring-1 ring-white/10">
            <div>
              <div className="text-xs font-medium text-blue-300">01 · 官方文档确认覆盖度</div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-emerald-400">
                  {exec.confirmedSolvablePct}%
                </span>
                <span className="text-xs text-slate-300">
                  需求有官方明确 TaskType（{exec.confirmedSolvableDemands}/{exec.totalDemands} 条 ·{' '}
                  {exec.confirmedCategoryCount}/{exec.activeCategoryCount} 类）
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                前三大需求
                {exec.top3Categories.length > 0 && (
                  <>
                    （{exec.top3Categories.map((c) => c.category.name).join('、')}）占比{' '}
                    <strong className="text-white">{exec.top3SharePct}%</strong>
                  </>
                )}
                ；均已核实到可用上游。
              </p>
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-xs">
              {exec.betaOnlyCategories.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                  <span>需实测确认：</span>
                  {exec.betaOnlyCategories.map((g) => (
                    <span
                      key={g.category.id}
                      className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-400/30"
                    >
                      {g.category.name} ({g.totalDemands}条)
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-emerald-300">全部需求类型均已找到官方明确支持的候选</span>
              )}
            </div>
          </div>

          {/* 02 给领导的 3 条硬核选型建议 */}
          <div className="flex flex-col justify-between rounded-xl bg-slate-800/60 p-4 ring-1 ring-white/10">
            <div className="text-xs font-medium text-blue-300">02 · 核验后的选型组合策略</div>
            <div className="mt-2.5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    P0 主力
                  </span>
                  <strong className="text-white">CapMonster / 2Captcha / Anti-Captcha</strong>
                </div>
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 rounded bg-blue-500/25 px-1.5 py-0.5 text-[11px] font-semibold text-blue-200">
                    降本坐标
                  </span>
                  <strong className="text-white">云码 / 超级鹰 / 图鉴</strong>
                  <span className="text-[11px] text-amber-300">（仅坐标无Token）</span>
                </div>
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 rounded bg-violet-500/25 px-1.5 py-0.5 text-[11px] font-semibold text-violet-200">
                    专项突破
                  </span>
                  <strong className="text-white">
                    长按 EzCaptcha($2) · 二维码 Anti-Captcha
                  </strong>
                </div>
              </div>
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-rose-300">
              重要排除：YesCaptcha 无 P0 能力；2Captcha PerimeterX 不可用
            </div>
          </div>

          {/* 03 官方公开价组合成本测算 */}
          <div className="flex flex-col justify-between rounded-xl bg-slate-800/60 p-4 ring-1 ring-white/10">
            <div>
              <div className="text-xs font-medium text-blue-300">03 · 官方公开价加权测算</div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-emerald-400">
                  {formatPrice(exec.optimalComboEffectivePer1k, displayCurrency)}
                </span>
                <span className="text-xs text-slate-300">/ 千次（按公司需求加权底价）</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-medium text-emerald-300">
                  较高价单平台省 {exec.savingsPctVsHigh}%
                </span>
                <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-slate-200">
                  较市场均价省 {exec.savingsPctVsAvg}%
                </span>
              </div>
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-xs text-slate-300">
              按 <strong className="text-white">{(monthlyK / 10).toFixed(0)}万次/月</strong>{' '}
              官方标价估算，年化差价约{' '}
              <strong className="text-sm font-bold text-emerald-400">
                {formatMoney(annualSavings, displayCurrency)}
              </strong>
              <span className="ml-1 text-[10px] text-slate-400">（不含未公开重试损耗）</span>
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
          <div className="text-xs text-slate-500">官方明确支持覆盖</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600">
            {exec.confirmedSolvablePct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {exec.confirmedCategoryCount}/{exec.activeCategoryCount} 类有专用接口
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs text-slate-500">需实测/部分支持类型</div>
          <div
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              exec.betaOnlyCategories.length > 0 ? 'text-amber-600' : 'text-emerald-600'
            }`}
          >
            {exec.betaOnlyCategories.length} 类
          </div>
          <div className="mt-1 truncate text-[11px] text-slate-400">
            {exec.betaOnlyCategories.length > 0
              ? exec.betaOnlyCategories.map((g) => g.category.name).join('、')
              : '全品类均有明确接口'}
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs text-slate-500">组合加权官方千次价</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-brand-600">
            {formatPrice(exec.optimalComboEffectivePer1k, displayCurrency)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-600">
            较市场均价省 {exec.savingsPctVsAvg}%（标称价）
          </div>
        </div>

        <div className="card col-span-2 p-4 lg:col-span-1">
          <div className="text-xs text-slate-500">已核验平台 / 内部实测</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {activeVendors.length} 家
            </span>
            <span className="text-xs text-slate-400">实测 {tests.length} 次</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {tests.length === 0 ? '待团队跑小流量内部压测' : '已纳入内部实测口径'}
          </div>
        </div>
      </div>

      {/* 图表组 A：需求结构 × 官方供给最低价 */}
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
                <h2 className="text-sm font-semibold text-slate-900">需求量排名 × 核验供给与最低价</h2>
                <p className="text-xs text-slate-400">
                  蓝=有官方明确支持 · 橙=仅部分/需实测 · 红=供应空白（柱尾为最低官方千次价）
                </p>
              </div>
            </div>
            <EChart option={demandSupplyBarOption} height={Math.max(300, distribution.length * 34)} />
          </section>
        </div>
      )}

      {/* 板块三：10 家通用平台 × 验证码真实能力核验矩阵 */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              10 家主流平台 × {displayedCategories.length} 类验证码核验能力矩阵
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              严格依据 {VERIFIED_AUDIT_DATE} 官方开发文档核对：
              <span className="ml-1.5 font-medium text-emerald-700">✅ 明确支持</span> ·
              <span className="ml-1.5 font-medium text-amber-700">◐ 部分/需实测/需定制</span> ·
              <span className="ml-1.5 text-slate-400">❌ 无对应能力</span>（另有 {pxSpecialVendors.length}{' '}
              家专门长按候选见下方清单）
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {categoriesByDemand.length > demandedCategoryCount && demandedCategoryCount > 0 && (
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setOnlyWithDemand(true)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    onlyWithDemand
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  仅看有需求 ({demandedCategoryCount})
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyWithDemand(false)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    !onlyWithDemand
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  全部类型 ({categoriesByDemand.length})
                </button>
              </div>
            )}
            <Link to="/sourcing" className="text-xs font-medium text-brand-600 hover:underline">
              细分比价 →
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-medium">
                  平台（批次）
                </th>
                {displayedCategories.map((c) => (
                  <th key={c.category.id} className="px-2 py-3 text-center font-medium">
                    <Link
                      to={`/sourcing?category=${c.category.id}`}
                      className="block leading-tight text-slate-700 hover:text-brand-600"
                      title={`${c.category.name}（需求 ${c.totalDemands} 条）`}
                    >
                      {c.category.name.replace(/验证码类型|人机验证|图像验证|图文验证|验证/g, '')}
                      <span className="mt-0.5 block text-[10px] font-normal text-slate-400">
                        {c.totalDemands}条
                      </span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {generalVendors.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-4 py-2.5 font-medium text-slate-900">
                    <div className="flex items-center gap-1.5">
                      <span>{v.name}</span>
                      {v.batch && (
                        <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-normal text-slate-500">
                          {v.batch}
                        </span>
                      )}
                    </div>
                  </td>
                  {displayedCategories.map((c) => {
                    const cap = capLookup.get(`${v.id}:${c.category.id}`);
                    if (!cap || cap.support_level === 'unsupported') {
                      return (
                        <td
                          key={c.category.id}
                          className="px-2 py-2.5 text-center text-slate-300"
                          title="官方文档无此能力"
                        >
                          ❌
                        </td>
                      );
                    }
                    const isConfirmed =
                      cap.support_level === 'strong' || cap.support_level === 'supported';
                    const conv = convertPrice(
                      cap.price_per_1k,
                      cap.currency,
                      displayCurrency,
                      usdToCny,
                    );
                    return (
                      <td
                        key={c.category.id}
                        className="px-2 py-2 text-center"
                        title={`${cap.task_type || ''}\n${cap.pricing_note || ''}\n${cap.evidence_source || ''}`}
                      >
                        <div
                          className={`inline-flex flex-col items-center rounded-md px-1.5 py-0.5 ${
                            isConfirmed
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          <span className="font-semibold leading-none">
                            {isConfirmed ? '✅' : '◐'}
                          </span>
                          <span className="mt-0.5 text-[10px] tabular-nums opacity-85">
                            {conv !== null ? formatPrice(conv, displayCurrency) : '询价'}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 图表组 B：官方月账单对比 + 10 家平台四维评分 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                月度官方账单估算（按 {(monthlyK / 10).toFixed(0)} 万次/月）
              </h2>
              <p className="text-xs text-slate-400">
                严格按官方公开均价计算（未含重试损耗）；绿色为按公司真实需求组合底价
              </p>
            </div>
          </div>
          <EChart
            option={costBarOption}
            height={Math.max(320, monthlyCostCompare.length * 32)}
          />
        </section>

        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">10 家通用平台综合引入评分拆解</h2>
              <p className="text-xs text-slate-400">
                需求匹配(40) + 稳定性(25) + 性价比(20) + 接入体验(15)
              </p>
            </div>
            <Link to="/vendors" className="text-xs font-medium text-brand-600 hover:underline">
              完整平台档案 →
            </Link>
          </div>
          <EChart
            option={rankingBarOption}
            height={Math.max(320, generalVendorInsights.length * 32)}
          />
        </section>
      </div>

      {/* 板块五：关键核验风险警示 + 长按排除清单 */}
      <section className="card overflow-hidden border-amber-200/80">
        <div className="border-b border-amber-200/70 bg-amber-50/50 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            核验风险与口径异常警示（避免选型踩坑）
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            以下问题均已在 2026-12-16 逐家抓取官方文档和价格接口时核实记录
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2">
          {VERIFIED_RISK_ALERTS.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-xl p-3.5 text-xs ring-1 ${
                alert.severity === 'high'
                  ? 'bg-rose-50/50 ring-rose-200'
                  : 'bg-slate-50 ring-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    alert.severity === 'high' ? 'bg-rose-500' : 'bg-amber-500'
                  }`}
                />
                {alert.title}
              </div>
              <p className="mt-1.5 leading-relaxed text-slate-600">{alert.detail}</p>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200">
          <button
            type="button"
            onClick={() => setShowExcluded((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <span>
              长按式（HUMAN/PerimeterX）已核实排除名单（{PRESS_AND_HOLD_EXCLUDED.length}{' '}
              家确认不支持，防止重复调研）
            </span>
            <span className="text-brand-600">{showExcluded ? '收起' : '展开查看证据'}</span>
          </button>
          {showExcluded && (
            <div className="overflow-x-auto border-t border-slate-100">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-medium">排除平台</th>
                    <th className="px-4 py-2 font-medium">排除原因</th>
                    <th className="px-4 py-2 font-medium">官方证据来源</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PRESS_AND_HOLD_EXCLUDED.map((item) => (
                    <tr key={item.name}>
                      <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-800">
                        {item.name}
                      </td>
                      <td className="px-4 py-2 text-slate-600">{item.reason}</td>
                      <td className="px-4 py-2 text-slate-400">{item.evidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 板块六：全部已核验平台决策总表 */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              全量已核验平台决策清单（{vendorInsights.length} 家）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              成功率/耗时严格标明「官网宣称」或「未公开」，待内部压测后切换为「实测」口径
            </p>
          </div>
          <Link to="/vendors" className="text-xs font-medium text-brand-600 hover:underline">
            展开完整商务条款与证据 →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">平台 / 批次 / 官网溯源</th>
                <th className="px-3 py-3 font-medium">人工复核</th>
                <th className="px-3 py-3 font-medium">选型定位</th>
                <th className="px-3 py-3 font-medium">综合分</th>
                <th className="px-3 py-3 font-medium">命中需求</th>
                <th className="px-3 py-3 font-medium">官方均千次价</th>
                <th className="px-3 py-3 font-medium">成功率 / 耗时口径</th>
                <th className="px-4 py-3 font-medium">核验核心结论</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendorInsights.map((vi) => {
                const isVerifiedByHuman = manualVerified.has(vi.vendor.id);
                const webUrl = safeUrl(vi.vendor.website);
                const priceUrl = safeUrl(vi.vendor.price_url);
                const docsUrl = safeUrl(vi.vendor.docs_url);
                return (
                  <tr key={vi.vendor.id} className="align-top hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900">{vi.vendor.name}</span>
                        {vi.vendor.batch && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                            {vi.vendor.batch}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="text-slate-400">{REGION_LABEL[vi.vendor.region]}</span>
                        {webUrl && (
                          <a
                            href={webUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-brand-600 hover:underline"
                          >
                            官网↗
                          </a>
                        )}
                        {priceUrl && (
                          <a
                            href={priceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-emerald-700 hover:underline"
                          >
                            价格页↗
                          </a>
                        )}
                        {docsUrl && (
                          <a
                            href={docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-500 hover:text-brand-600 hover:underline"
                          >
                            文档↗
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleManualVerify(vi.vendor.id)}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset transition ${
                          isVerifiedByHuman
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/25 hover:bg-emerald-100'
                            : 'bg-slate-50 text-slate-500 ring-slate-300/80 hover:bg-slate-100 hover:text-slate-700'
                        }`}
                        title="点开左侧官网/价格页确认属实后，点击此处打勾记录"
                      >
                        {isVerifiedByHuman ? '✓ 已人工核实' : '待人工复核'}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${VENDOR_STATUS_STYLE[vi.vendor.status]}`}
                      >
                        {VENDOR_STATUS_LABEL[vi.vendor.status]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="text-base font-bold tabular-nums text-brand-600">
                        {vi.score.total}
                      </span>
                      <span className="text-[10px] text-slate-400">/100</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <div className="font-semibold text-slate-900">{vi.totalDemandCoveragePct}%</div>
                      <div className="text-[11px] text-slate-400">{vi.coveredTotalDemands} 条需求</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-medium tabular-nums text-slate-900">
                      {formatPrice(vi.avgConvertedPrice, displayCurrency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <div>
                        {vi.avgSuccessRate !== null ? (
                          <span className="text-slate-800">
                            官网宣称 {vi.avgSuccessRate}%
                          </span>
                        ) : (
                          <span className="text-slate-400">成功率未公开</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {vi.avgLatencySec !== null ? `官网约 ${vi.avgLatencySec}s` : '耗时未公开'}
                      </div>
                    </td>
                    <td className="max-w-[280px] px-4 py-3 leading-relaxed text-slate-600">
                      {vi.vendor.summary}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 板块七：分品类「一类一策」选型落地总表 */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              分品类选型落地方案矩阵（一类一策）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              按公司真实需求量从高到低排列，明确每一类的首选上游、备选/降本上游、最低官方价与核验口径
            </p>
          </div>
          <Link to="/sourcing" className="text-xs font-medium text-brand-600 hover:underline">
            展开全量比价明细 →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">验证码类型</th>
                <th className="px-3 py-3 font-medium">需求量（占比）</th>
                <th className="px-3 py-3 font-medium">供给状态</th>
                <th className="px-3 py-3 font-medium">推荐首选平台</th>
                <th className="px-3 py-3 font-medium">备选 / 降本平台</th>
                <th className="px-3 py-3 font-medium">最低官方千次价</th>
                <th className="px-3 py-3 font-medium">成功率 / 耗时（口径）</th>
                <th className="px-4 py-3 font-medium">选型落地建议</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedCategories.map((item) => {
                const share = scoped.length
                  ? ((item.totalDemands / scoped.length) * 100).toFixed(1)
                  : '0.0';
                const confirmed = item.usableCapabilities.filter(
                  (u) =>
                    u.capability.support_level === 'strong' ||
                    u.capability.support_level === 'supported',
                );
                const top1 = confirmed[0] ?? item.usableCapabilities[0];
                const top2 = confirmed[1] ?? item.usableCapabilities[1];

                let advice = '已有明确官方文档支持，建议小流量实测接入';
                if (item.supplyState === 'gap') {
                  advice = '通用打码市场空白，建议业务侧评估交互或专项定制';
                } else if (confirmed.length === 0) {
                  advice = '各家均未文档化专用接口，仅部分路线可尝试，须先小流量实测';
                } else if (top1 && item.lowestPriceVendor && item.lowestPriceVendor.region === 'domestic' && top1.vendor.region !== 'domestic') {
                  advice = `Token 走 ${top1.vendor.name}，自驱浏览器降本可走 ${item.lowestPriceVendor.name}（仅坐标）`;
                } else if (top1 && top2) {
                  advice = `首选 ${top1.vendor.name}，配置 ${top2.vendor.name} 备切并实测验证成功率`;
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
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                          confirmed.length > 0
                            ? CATEGORY_SUPPLY_STYLE[item.supplyState]
                            : 'bg-amber-50 text-amber-700 ring-amber-600/20'
                        }`}
                      >
                        {confirmed.length > 0
                          ? `${confirmed.length}家明确支持`
                          : item.usableCapabilities.length > 0
                            ? '仅部分/需实测'
                            : CATEGORY_SUPPLY_LABEL[item.supplyState]}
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
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-slate-600">
                      {item.bestSuccessRate !== null ? `官网 ${item.bestSuccessRate}%` : '未公开'}
                      <span className="mx-1 text-slate-300">/</span>
                      {item.fastestLatency !== null ? `${item.fastestLatency}s` : '未公开'}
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
