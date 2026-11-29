import { useMemo, useState } from 'react';
import EChart from '../components/EChart';
import { useData } from '../lib/store';
import { RANGE_LABEL, type TimeRange } from '../lib/types';

const RANGES: TimeRange[] = ['today', '7d', '30d', 'all'];

const BAR_COLORS = ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];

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
  const { records, categories, loading } = useData();
  const [range, setRange] = useState<TimeRange>('7d');

  const activeCategories = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);

  // 已停用的分类仍可能有历史记录，图表中保留并标注
  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.is_deleted ? `${c.name}（已停用）` : c.name);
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
      .map(([id, count]) => ({ id, name: categoryName.get(id) ?? '未知分类', count }))
      .sort((a, b) => b.count - a.count);
  }, [scoped, categoryName]);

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
        orient: 'vertical',
        right: 0,
        top: 'middle',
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
          data: distribution.map((d, i) => ({
            name: d.name,
            value: d.count,
            itemStyle: { color: BAR_COLORS[i % BAR_COLORS.length] },
          })),
        },
      ],
      color: BAR_COLORS,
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
          data: ordered.map((d, i) => ({
            value: d.count,
            itemStyle: {
              color: i === ordered.length - 1 ? '#1d4ed8' : '#93c5fd',
              borderRadius: [0, 4, 4, 0],
            },
          })),
          barMaxWidth: 26,
          label: {
            show: true,
            position: 'right',
            color: '#475569',
            fontSize: 12,
          },
        },
      ],
    };
  }, [distribution]);

  const empty = distribution.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">数据总览</h1>
          <p className="mt-1 text-sm text-slate-500">客户需求实时统计，数据来自线上数据库</p>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
            <EChart option={pieOption} height={320} />
          </section>

          <section className="card p-5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">各类需求数量排名</h2>
              <span className="text-xs text-slate-400">由高到低</span>
            </div>
            <EChart option={barOption} height={320} />
          </section>
        </div>
      )}
    </div>
  );
}
