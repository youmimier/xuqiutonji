import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EChart from '../components/EChart';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { buildTypeStats, customerKey, emptyStats } from '../lib/radar';
import {
  PRIORITY_LABEL,
  PRODUCT_STATUS_LABEL,
  SUPPORT_STATUS_LABEL,
  SUPPORT_STATUS_STYLE,
  TECH_STATUS_LABEL,
  type Priority,
  type ProductStatus,
  type SupportStatus,
  type TechStatus,
} from '../lib/types';

type RadarRange = 'all' | '30d' | '7d';

const RANGE_OPTIONS: { id: RadarRange; label: string }[] = [
  { id: 'all', label: '全部时间' },
  { id: '30d', label: '近 30 天' },
  { id: '7d', label: '近 7 天' },
];

const PALETTE = ['#2563eb', '#f97316', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#84cc16'];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return dayKey(d);
}

function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-slate-400">{hint}</div>}
    </div>
  );
}

export default function Radar() {
  const { categories, records, votes, updateCategoryMeta, importCommonTypes } = useData();
  const { taxonomy, roadmap, permissions } = useV3();

  const [range, setRange] = useState<RadarRange>('all');
  const [query, setQuery] = useState('');
  const [supportFilter, setSupportFilter] = useState<'' | SupportStatus>('');
  const [priorityFilter, setPriorityFilter] = useState<'' | Priority>('');
  const [onlyDemanded, setOnlyDemanded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const active = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);

  const scopedRecords = useMemo(() => {
    if (range === 'all') return records;
    const cutoff = daysAgoIso(range === '7d' ? 6 : 29);
    return records.filter((r) => r.record_date >= cutoff);
  }, [records, range]);

  const stats = useMemo(() => buildTypeStats(scopedRecords, votes), [scopedRecords, votes]);

  const rows = useMemo(
    () =>
      active
        .map((c) => ({ c, s: stats.get(c.id) ?? emptyStats(), meta: taxonomy[c.id] }))
        .sort((a, b) => b.s.mentions - a.s.mentions || b.s.votes - a.s.votes),
    [active, stats, taxonomy],
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ c, s, meta }) => {
      if (onlyDemanded && s.mentions === 0) return false;
      if (supportFilter && c.support_status !== supportFilter) return false;
      if (priorityFilter && c.priority !== priorityFilter) return false;
      if (q) {
        const hay = [
          c.name,
          c.category,
          meta?.en_name ?? '',
          meta?.risk_provider ?? '',
          ...(meta?.aliases ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, onlyDemanded, supportFilter, priorityFilter, query]);

  const kpi = useMemo(() => {
    const customers = new Set(scopedRecords.map(customerKey));
    const cut7 = daysAgoIso(6);
    const cut30 = daysAgoIso(29);
    const recent7 = records.filter((r) => r.record_date >= cut7).length;
    const recent30 = records.filter((r) => r.record_date >= cut30).length;
    const demandedTypes = rows.filter((r) => r.s.mentions > 0).length;
    const unsupportedDemands = scopedRecords.filter((r) => r.result !== 'supported').length;
    const scheduled = roadmap.filter((r) => r.status === 'scheduled' || r.status === 'in_progress').length;
    const launched = roadmap.filter((r) => r.status === 'launched').length;
    return {
      total: scopedRecords.length,
      demandedTypes,
      totalTypes: active.length,
      customers: customers.size,
      unsupportedDemands,
      recent7,
      recent30,
      scheduled,
      launched,
    };
  }, [scopedRecords, records, rows, active.length, roadmap]);

  const topWebsites = useMemo(() => {
    const agg = new Map<string, { site: string; count: number; customers: Set<string> }>();
    for (const r of scopedRecords) {
      const site = r.website.trim().toLowerCase();
      if (!site) continue;
      const cur = agg.get(site) ?? { site, count: 0, customers: new Set<string>() };
      cur.count += 1;
      cur.customers.add(customerKey(r));
      agg.set(site, cur);
    }
    return [...agg.values()]
      .sort((a, b) => b.count - a.count || b.customers.size - a.customers.size)
      .slice(0, 8);
  }, [scopedRecords]);

  // 按实际需求日期 (record_date) 统计趋势：7d/30d 按日，全部时间按月聚合
  const trendOption = useMemo(() => {
    let labels: string[] = [];
    let values: number[] = [];

    if (range === 'all') {
      const byMonth = new Map<string, number>();
      for (const r of scopedRecords) {
        const ym = r.record_date.slice(0, 7);
        byMonth.set(ym, (byMonth.get(ym) ?? 0) + 1);
      }
      const months = [...byMonth.keys()].sort();
      labels = months;
      values = months.map((m) => byMonth.get(m) ?? 0);
    } else {
      const span = range === '7d' ? 7 : 30;
      const days: string[] = [];
      const counts = new Map<string, number>();
      const now = new Date();
      for (let i = span - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = dayKey(d);
        days.push(key);
        counts.set(key, 0);
      }
      for (const r of scopedRecords) {
        if (counts.has(r.record_date)) {
          counts.set(r.record_date, (counts.get(r.record_date) ?? 0) + 1);
        }
      }
      labels = days.map((d) => d.slice(5));
      values = days.map((d) => counts.get(d) ?? 0);
    }

    return {
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          name: '需求记录数',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: values,
          lineStyle: { color: '#2563eb', width: 2.5 },
          itemStyle: { color: '#2563eb' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(37,99,235,0.2)' },
                { offset: 1, color: 'rgba(37,99,235,0.02)' },
              ],
            },
          },
        },
      ],
    };
  }, [scopedRecords, range]);

  const rankOption = useMemo(() => {
    const top = rows.filter((r) => r.s.mentions > 0).slice(0, 10).reverse();
    return {
      grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { dataIndex: number }[]) => {
          const hit = top[params[0].dataIndex];
          if (!hit) return '';
          return `<strong>${hit.c.name}</strong><br/>提及次数：${hit.s.mentions} 次<br/>独立客户：${hit.s.customers} 位<br/>内部关注票：${hit.s.votes} 票`;
        },
      },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: top.map((r) => r.c.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#334155', fontSize: 12, width: 120, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          data: top.map((r, i) => ({
            value: r.s.mentions,
            itemStyle: {
              color: i === top.length - 1 ? '#1d4ed8' : '#60a5fa',
              borderRadius: [0, 6, 6, 0],
            },
          })),
          barMaxWidth: 20,
          label: { show: true, position: 'right', color: '#64748b', fontSize: 11 },
        },
      ],
    };
  }, [rows]);

  const pieOption = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.c.category, (map.get(r.c.category) ?? 0) + r.s.mentions);
    const data = [...map.entries()].filter(([, v]) => v > 0).map(([name, value]) => ({ name, value }));
    return {
      tooltip: { trigger: 'item', formatter: '{b}<br/>{c} 次提及（{d}%）' },
      legend: {
        orient: 'vertical',
        right: 0,
        top: 'middle',
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#64748b', fontSize: 12 },
      },
      series: [
        {
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['36%', '50%'],
          itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
          label: { show: false },
          emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold', formatter: '{b}\n{c}' } },
          data,
        },
      ],
      color: PALETTE,
    };
  }, [rows]);

  function exportCsv() {
    const header = [
      '类型名称',
      '英文名',
      '风控厂商',
      '别名',
      '类型分类',
      '当前支持状态',
      '用户提及次数',
      '独立客户数',
      '内部投票数',
      '需求优先级',
      '技术评估状态',
      '产品更新状态',
    ];
    const body = filteredRows.map(({ c, s, meta }) => [
      c.name,
      meta?.en_name ?? '',
      meta?.risk_provider ?? '',
      (meta?.aliases ?? []).join(' / '),
      c.category,
      SUPPORT_STATUS_LABEL[c.support_status],
      s.mentions,
      s.customers,
      s.votes,
      PRIORITY_LABEL[c.priority],
      TECH_STATUS_LABEL[c.tech_status],
      PRODUCT_STATUS_LABEL[c.product_status],
    ]);
    const csv = [header, ...body]
      .map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `需求分析雷达_${range}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('已导出脱敏分析 CSV（含风控厂商与别名字段，不含客户隐私）');
    window.setTimeout(() => setMessage(null), 3000);
  }

  async function onImportCommon() {
    setImporting(true);
    const res = await importCommonTypes();
    setImporting(false);
    if (res.error) {
      setMessage(`导入失败：${res.error}`);
    } else if (res.imported === 0) {
      setMessage(`常见类型已全部存在（跳过 ${res.skipped} 个）`);
    } else {
      setMessage(
        `已导入 ${res.imported} 个常见类型${res.skipped ? `，跳过 ${res.skipped} 个已存在` : ''}`,
      );
    }
    window.setTimeout(() => setMessage(null), 4000);
  }

  async function patch(id: string, patchObj: Parameters<typeof updateCategoryMeta>[1]) {
    if (!permissions.canEditRoadmap) return;
    const res = await updateCategoryMeta(id, patchObj);
    if (res.error) {
      setMessage(`保存失败：${res.error}`);
      window.setTimeout(() => setMessage(null), 4000);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">需求分析雷达</h1>
          <p className="mt-1 text-sm text-slate-500">
            按验证类型、独立客户、目标网站与时间窗口多维透视需求热度，联动供应链与路线图决策
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  range === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {permissions.canAuditDiscoveries && (
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => void onImportCommon()}
              disabled={importing}
            >
              {importing ? '导入中…' : '导入常见类型'}
            </button>
          )}
          <button type="button" className="btn-ghost text-xs" onClick={exportCsv}>
            导出脱敏 CSV
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-600/20">
          {message}
        </div>
      )}

      {/* 3.0 核心统计 KPI（严格区分记录数 vs 独立客户数） */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard label="需求记录数" value={kpi.total} hint={`近7天 +${kpi.recent7} · 近30天 +${kpi.recent30}`} />
        <StatCard label="独立客户数" value={kpi.customers} hint="按账号/来源去重" />
        <StatCard
          label="有需求类型 / 库总数"
          value={`${kpi.demandedTypes}/${kpi.totalTypes}`}
          hint="去重标准类型"
        />
        <StatCard label="未支持需求数" value={kpi.unsupportedDemands} hint="待处理或不支持记录" />
        <StatCard label="已进入排期/研发" value={kpi.scheduled} hint="来自路线图工作台" />
        <StatCard label="已上线支持" value={kpi.launched} hint="已关联发版记录" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">验证类型热度排行</h2>
            <span className="text-xs text-slate-400">按提及次数 Top 10（悬浮看独立客户）</span>
          </div>
          <EChart option={rankOption} height={300} />
        </section>

        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">需求变化趋势</h2>
            <span className="text-xs text-slate-400">
              {range === 'all' ? '按需求发生月份聚合' : range === '30d' ? '近 30 天（按实际需求日期）' : '近 7 天（按实际需求日期）'}
            </span>
          </div>
          <EChart option={trendOption} height={300} />
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="card p-5 xl:col-span-7">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">客户需求分类分布</h2>
            <span className="text-xs text-slate-400">按交互大类占比</span>
          </div>
          <EChart option={pieOption} height={260} />
        </section>

        <section className="card p-5 xl:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">高频目标网站排行</h2>
            <span className="text-xs text-slate-400">按域名汇总（Top 8）</span>
          </div>
          {topWebsites.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              当前时间范围内暂无填写「目标网站」的记录；登记需求时填写域名可自动聚合展示。
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {topWebsites.map((item, idx) => (
                <li key={item.site} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-4 text-right font-semibold tabular-nums text-slate-400">
                      {idx + 1}
                    </span>
                    <span className="truncate font-medium text-slate-800">{item.site}</span>
                  </div>
                  <div className="shrink-0 tabular-nums text-slate-500">
                    <strong className="text-slate-900">{item.count}</strong> 条 · {item.customers.size} 客户
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">验证类型多维分析表</h2>
            <p className="text-xs text-slate-400">
              {permissions.canEditRoadmap
                ? '支持按名称/别名/厂商筛选，并直接维护支持状态与评估进度'
                : '当前角色为只读视角，切换管理员/产品经理/技术研发可调整状态'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              className="input w-48 py-1.5 text-xs"
              placeholder="搜名称、别名或风控厂商…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className="input w-auto py-1.5 text-xs"
              value={supportFilter}
              onChange={(e) => setSupportFilter(e.target.value as '' | SupportStatus)}
            >
              <option value="">全部支持状态</option>
              {(Object.keys(SUPPORT_STATUS_LABEL) as SupportStatus[]).map((k) => (
                <option key={k} value={k}>
                  {SUPPORT_STATUS_LABEL[k]}
                </option>
              ))}
            </select>
            <select
              className="input w-auto py-1.5 text-xs"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as '' | Priority)}
            >
              <option value="">全部优先级</option>
              {(Object.keys(PRIORITY_LABEL) as Priority[]).map((k) => (
                <option key={k} value={k}>
                  {PRIORITY_LABEL[k]}
                </option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center gap-1.5 text-slate-600">
              <input
                type="checkbox"
                checked={onlyDemanded}
                onChange={(e) => setOnlyDemanded(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              仅看有需求
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">类型名称 / 厂商</th>
                <th className="px-3 py-3 font-medium">分类</th>
                <th className="px-3 py-3 text-right font-medium">提及</th>
                <th className="px-3 py-3 text-right font-medium">独立客户</th>
                <th className="px-3 py-3 text-right font-medium">投票</th>
                <th className="px-3 py-3 font-medium">支持状态</th>
                <th className="px-3 py-3 font-medium">需求优先级</th>
                <th className="px-3 py-3 font-medium">技术评估</th>
                <th className="px-3 py-3 font-medium">产品更新</th>
                <th className="px-4 py-3 text-right font-medium">联动</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map(({ c, s, meta }) => (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{c.name}</div>
                    {(meta?.risk_provider || meta?.en_name) && (
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {[meta?.risk_provider, meta?.en_name].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-500">{c.category}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">{s.mentions}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{s.customers}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{s.votes}</td>
                  <td className="px-3 py-3">
                    {permissions.canEditRoadmap ? (
                      <select
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                        value={c.support_status}
                        onChange={(e) => void patch(c.id, { support_status: e.target.value as SupportStatus })}
                      >
                        {(Object.keys(SUPPORT_STATUS_LABEL) as SupportStatus[]).map((k) => (
                          <option key={k} value={k}>
                            {SUPPORT_STATUS_LABEL[k]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_STATUS_STYLE[c.support_status]}`}
                      >
                        {SUPPORT_STATUS_LABEL[c.support_status]}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <select
                      disabled={!permissions.canEditRoadmap}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs disabled:bg-slate-50 disabled:text-slate-500"
                      value={c.priority}
                      onChange={(e) => void patch(c.id, { priority: e.target.value as Priority })}
                    >
                      {(Object.keys(PRIORITY_LABEL) as Priority[]).map((k) => (
                        <option key={k} value={k}>
                          {PRIORITY_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <select
                      disabled={!permissions.canEditRoadmap}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs disabled:bg-slate-50 disabled:text-slate-500"
                      value={c.tech_status}
                      onChange={(e) => void patch(c.id, { tech_status: e.target.value as TechStatus })}
                    >
                      {(Object.keys(TECH_STATUS_LABEL) as TechStatus[]).map((k) => (
                        <option key={k} value={k}>
                          {TECH_STATUS_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <select
                      disabled={!permissions.canEditRoadmap}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs disabled:bg-slate-50 disabled:text-slate-500"
                      value={c.product_status}
                      onChange={(e) => void patch(c.id, { product_status: e.target.value as ProductStatus })}
                    >
                      {(Object.keys(PRODUCT_STATUS_LABEL) as ProductStatus[]).map((k) => (
                        <option key={k} value={k}>
                          {PRODUCT_STATUS_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Link
                      to={`/sourcing?category=${c.id}`}
                      className="mr-2 font-medium text-brand-600 hover:underline"
                    >
                      选型
                    </Link>
                    <Link to="/roadmap" className="font-medium text-slate-600 hover:text-slate-900 hover:underline">
                      路线图
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
