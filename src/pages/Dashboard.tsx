import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EChart from '../components/EChart';
import SupplySetupBanner from '../components/SupplySetupBanner';
import { useData } from '../lib/store';
import {
  CATEGORY_SUPPLY_LABEL,
  CATEGORY_SUPPLY_STYLE,
  buildCategoryInsights,
  buildVendorInsights,
  formatPrice,
} from '../lib/intelligence';
import {
  RANGE_LABEL,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUS_STYLE,
  type TimeRange,
} from '../lib/types';

const RANGES: TimeRange[] = ['today', '7d', '30d', 'all'];

// 分类较多时也能互相区分：色相拉开，而非同色深浅
const PALETTE = [

  '#2563eb', // 蓝
  '#f97316', // 橙
  '#10b981', // 绿
  '#8b5cf6', // 紫
  '#ef4444', // 红
  '#06b6d4', // 青
  '#ec4899', // 粉
  '#84cc16', // 黄绿
  '#475569', // 石板灰（与所有彩色都能区分）
  '#92400e', // 深棕
];

/**
 * 前 10 个分类用挑好的色值；再多时按黄金角在色环上均匀取色，
 * 保证第 11、12 个分类也不会和前面撞色。
 */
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

function StatCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: number;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="card p-5">
      <div className="text-sm text-slate-500">{label}</div>
      <div
        className={`mt-2 text-3xl font-semibold tabular-nums ${accent ? 'text-brand-600' : 'text-slate-900'}`}
      >
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-400">{hint}</div>
    </div>
  );
}

export default function Dashboard() {
  const {
    records,
    categories,
    vendors,
    capabilities,
    tests,
    supplyReady,
    displayCurrency,
    usdToCny,
    loading,
  } = useData();
  const [range, setRange] = useState<TimeRange>('all');

  const activeCategories = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);

  // 已停用的分类仍可能有历史记录，图表中保留并标注
  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.is_deleted ? `${c.name}（已停用）` : c.name);
    return map;
  }, [categories]);

  // 颜色跟随分类本身，饼图与柱状图一一对应；新增分类自动分配新颜色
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
    // record_date 为 YYYY-MM-DD 字符串，按字符串比较即可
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

  const distribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of scoped) counts.set(r.category_id, (counts.get(r.category_id) ?? 0) + 1);
    return [...counts.entries()]
      .map(([id, count]) => ({
        id,
        name: categoryName.get(id) ?? '未知分类',
        count,
        color: colorById.get(id) ?? '#94a3b8',
      }))
      .sort((a, b) => b.count - a.count);
  }, [scoped, categoryName, colorById]);

  const pendingCount = useMemo(
    () => scoped.filter((r) => r.result === 'pending').length,
    [scoped],
  );

  const pieOption = useMemo(
    () => ({
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${p.name}<br/>数量：${p.value}（${p.percent}%）`,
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
          radius: ['42%', '68%'],
          center: ['36%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
          label: {
            show: false,
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 13,
              fontWeight: 'bold',
              formatter: '{b}\n{c} 条',
            },
          },
          labelLine: { show: false },
          data: distribution.map((d) => ({
            name: d.name,
            value: d.count,
            itemStyle: { color: d.color },
          })),
        },
      ],
      color: PALETTE,
    }),
    [distribution, scoped.length],
  );

  const barOption = useMemo(() => {
    const ordered = [...distribution].sort((a, b) => a.count - b.count);
    return {
      grid: { left: 8, right: 40, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { name: string; value: number }[]) =>
          `${params[0].name}<br/>需求数量：${params[0].value}`,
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
        axisLabel: { color: '#475569', width: 120, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          data: ordered.map((d, i) => {
            const isTop = i === ordered.length - 1;
            return {
              value: d.count,
              itemStyle: {
                color: d.color,
                borderRadius: [0, 4, 4, 0],
                // 需求最多的类型：加阴影描边突出，颜色仍与其他图保持一致
                shadowBlur: isTop ? 12 : 0,
                shadowColor: isTop ? 'rgba(15, 23, 42, 0.22)' : 'transparent',
              },
            };
          }),
          barMaxWidth: 26,
          label: {
            show: true,
            position: 'right',
            color: '#475569',
            fontSize: 12,
            formatter: (p: { value: number; dataIndex: number }) =>
              p.dataIndex === ordered.length - 1 ? `{top|${p.value}}` : String(p.value),
            rich: { top: { color: '#1e293b', fontWeight: 'bold', fontSize: 13 } },
          },
        },
      ],
    };
  }, [distribution]);

  const empty = distribution.length === 0;

  const activeVendors = useMemo(() => vendors.filter((v) => !v.is_archived), [vendors]);

  const supplySnapshot = useMemo(() => {
    if (!supplyReady) return null;
    const catInsights = buildCategoryInsights(
      categories,
      scoped,
      activeVendors,
      capabilities,
      displayCurrency,
      usdToCny,
    );
    const vendorInsights = buildVendorInsights(
      activeVendors,
      capabilities,
      tests,
      scoped,
      displayCurrency,
      usdToCny,
    )
      .filter((v) => v.vendor.status !== 'rejected')
      .sort((a, b) => b.score.total - a.score.total || b.coveredUnmetDemands - a.coveredUnmetDemands);

    const priorityGaps = catInsights
      .filter((c) => c.totalDemands > 0)
      .slice(0, 5);
    const gapCount = catInsights.filter((c) => c.supplyState === 'gap').length;
    const coveredCats = catInsights.filter(
      (c) => !c.category.is_deleted && c.usableCapabilities.length > 0,
    ).length;

    return {
      priorityGaps,
      topVendors: vendorInsights.slice(0, 5),
      gapCount,
      coveredCats,
      integratedCount: activeVendors.filter((v) => v.status === 'integrated').length,
    };
  }, [supplyReady, categories, scoped, activeVendors, capabilities, tests, displayCurrency, usdToCny]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">情报总览</h1>
          <p className="mt-1 text-sm text-slate-500">
            验证码需求统计与上游供应链匹配驾驶舱，全部数据来自线上数据库实时计算
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                range === r
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {RANGE_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="客户需求总数"
          value={loading ? 0 : scoped.length}
          hint={`统计范围：${RANGE_LABEL[range]}`}
          accent
        />
        <StatCard label="今日新增需求" value={loading ? 0 : todayCount} hint={todayStr} />
        <StatCard
          label="需求类型总数"
          value={activeCategories.length}
          hint={`待处理 ${pendingCount} 条（当前范围）`}
        />
        <div className="card p-5">
          <div className="text-sm text-slate-500">上游平台储备</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums text-emerald-600">
              {supplyReady ? activeVendors.length : 0}
            </span>
            {supplySnapshot && (
              <span className="text-xs text-slate-400">
                已接入 {supplySnapshot.integratedCount} · 覆 {supplySnapshot.coveredCats}/
                {activeCategories.length} 类
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {supplySnapshot
              ? supplySnapshot.gapCount > 0
                ? `${supplySnapshot.gapCount} 类验证码存在供应空白`
                : '点击左侧进入供需匹配与比价'
              : '待初始化供应链扩展表'}
          </div>
        </div>
      </div>

      {empty ? (
        <div className="card flex flex-col items-center justify-center gap-2 py-20 text-center">
          <div className="text-sm font-medium text-slate-700">该时间范围内还没有需求记录</div>
          <div className="text-sm text-slate-400">到「需求记录」页面新增第一条，图表会自动更新</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <section className="card p-5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">客户需求类型占比</h2>
              <span className="text-xs text-slate-400">共 {scoped.length} 条</span>
            </div>
            <EChart option={pieOption} height={Math.max(320, distribution.length * 38)} />
          </section>

          <section className="card p-5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">各类需求数量排名</h2>
              <span className="text-xs text-slate-400">由高到低</span>
            </div>
            <EChart option={barOption} height={Math.max(320, distribution.length * 38)} />
          </section>
        </div>
      )}

      {/* 供应链情报联动速览 */}
      {!supplyReady ? (
        <SupplySetupBanner compact />
      ) : (
        supplySnapshot && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">重点需求与上游供应状态</h2>
                  <p className="text-xs text-slate-400">
                    按当前时间范围（{RANGE_LABEL[range]}）的未满足缺口优先排列
                  </p>
                </div>
                <Link to="/sourcing" className="text-xs font-medium text-brand-600 hover:underline">
                  进入选型中心 →
                </Link>
              </div>
              {supplySnapshot.priorityGaps.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-400">
                  当前时间范围内暂无需求数据
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {supplySnapshot.priorityGaps.map((item) => (
                    <li
                      key={item.category.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-slate-900">
                            {item.category.name}
                          </span>
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${CATEGORY_SUPPLY_STYLE[item.supplyState]}`}
                          >
                            {CATEGORY_SUPPLY_LABEL[item.supplyState]}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          需求 {item.totalDemands} 条
                          {item.unmetDemands > 0 && (
                            <span className="ml-1.5 font-medium text-rose-600">
                              · 未满足 {item.unmetDemands}
                            </span>
                          )}
                          <span className="ml-1.5">
                            · {item.usableCapabilities.length} 家上游支持
                          </span>
                          {item.lowestPrice !== null && (
                            <span className="ml-1.5">
                              · 最低 {formatPrice(item.lowestPrice, displayCurrency)}/千次
                            </span>
                          )}
                        </div>
                      </div>
                      <Link
                        to={`/sourcing?category=${item.category.id}`}
                        className="shrink-0 rounded-md px-2.5 py-1 font-medium text-brand-600 hover:bg-brand-50"
                      >
                        比价选型
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">值得关注的上游平台 Top 5</h2>
                  <p className="text-xs text-slate-400">
                    综合需求覆盖、稳定性与性价比实时排序
                  </p>
                </div>
                <Link to="/vendors" className="text-xs font-medium text-brand-600 hover:underline">
                  管理上游平台库 →
                </Link>
              </div>
              {supplySnapshot.topVendors.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-400">
                  暂无上游平台记录，前往「上游平台库」新增第一家打码平台
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {supplySnapshot.topVendors.map((vi, idx) => (
                    <li
                      key={vi.vendor.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-slate-50/70"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-slate-900">
                              {vi.vendor.name}
                            </span>
                            <span
                              className={`inline-flex shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${VENDOR_STATUS_STYLE[vi.vendor.status]}`}
                            >
                              {VENDOR_STATUS_LABEL[vi.vendor.status]}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-400">
                            可覆盖 {vi.coveredTotalDemands} 条需求（未满足 {vi.coveredUnmetDemands}） ·{' '}
                            {vi.actionHint}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-bold tabular-nums text-brand-600">
                          {vi.score.total}分
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {vi.avgSuccessRate !== null ? `稳 ${vi.avgSuccessRate}%` : `评 ${vi.avgRating}/5`}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )
      )}
    </div>
  );
}
