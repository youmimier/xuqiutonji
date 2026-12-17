import { useMemo, useState } from 'react';
import EChart from '../components/EChart';
import { useData } from '../lib/store';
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

const PALETTE = ['#2563eb', '#f97316', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#84cc16'];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card p-5">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1.5 text-3xl font-semibold tabular-nums text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export default function Radar() {
  const { categories, records, votes, updateCategoryMeta, importCommonTypes } = useData();
  const [message, setMessage] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const active = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);
  const stats = useMemo(() => buildTypeStats(records, votes), [records, votes]);

  const rows = useMemo(
    () =>
      active
        .map((c) => ({ c, s: stats.get(c.id) ?? emptyStats() }))
        .sort((a, b) => b.s.mentions - a.s.mentions),
    [active, stats],
  );

  const kpi = useMemo(() => {
    const customers = new Set(records.map(customerKey));
    const pending = active.filter((c) => c.priority === 'pending').length;
    const planned = active.filter((c) => c.product_status !== 'unplanned').length;
    return {
      total: records.length,
      types: active.length,
      customers: customers.size,
      pending,
      planned,
    };
  }, [records, active]);

  const trendOption = useMemo(() => {
    const days: string[] = [];
    const counts = new Map<string, number>();
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = dayKey(d);
      days.push(key);
      counts.set(key, 0);
    }
    for (const r of records) {
      const key = dayKey(new Date(r.created_at));
      if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return {
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: days.map((d) => d.slice(5)),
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
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: days.map((d) => counts.get(d) ?? 0),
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
                { offset: 0, color: 'rgba(37,99,235,0.22)' },
                { offset: 1, color: 'rgba(37,99,235,0.02)' },
              ],
            },
          },
        },
      ],
    };
  }, [records]);

  const rankOption = useMemo(() => {
    const top = rows.slice(0, 10).reverse();
    return {
      grid: { left: 8, right: 40, top: 8, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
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
        axisLabel: { color: '#334155', fontSize: 12, width: 110, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          data: top.map((r, i) => ({
            value: r.s.mentions,
            itemStyle: {
              color: i === top.length - 1 ? '#1d4ed8' : '#93c5fd',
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

  const pendingList = useMemo(() => rows.filter((r) => r.c.priority === 'pending').slice(0, 6), [rows]);

  function exportCsv() {
    const header = [
      '类型名称',
      '类型分类',
      '当前支持状态',
      '用户提及次数',
      '涉及客户数',
      '投票数',
      '需求优先级',
      '技术评估状态',
      '产品更新状态',
    ];
    const body = rows.map(({ c, s }) => [
      c.name,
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
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `验证类型数据库-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('已导出 CSV（可用 Excel 打开）');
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
          <h1 className="text-xl font-semibold text-slate-900">需求分析</h1>
          <p className="mt-1 text-sm text-slate-500">验证类型数据库 · 需求热度 · 增长趋势</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void onImportCommon()}
            disabled={importing}
          >
            {importing ? '导入中…' : '一键导入常见类型'}
          </button>
          <button type="button" className="btn-ghost" onClick={exportCsv}>
            导出 CSV
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-600/20">
          {message}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="需求总数" value={kpi.total} hint="全部用户提交" />
        <StatCard label="验证类型数" value={kpi.types} hint="去重后的类型" />
        <StatCard label="独立客户数" value={kpi.customers} hint="按提交来源去重" />
        <StatCard label="待评估类型" value={kpi.pending} hint={`已纳入规划 ${kpi.planned} 个`} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">验证类型热度排行</h2>
            <span className="text-xs text-slate-400">按提及次数 Top 10</span>
          </div>
          <EChart option={rankOption} height={320} />
        </section>

        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">需求增长趋势</h2>
            <span className="text-xs text-slate-400">最近 14 天</span>
          </div>
          <EChart option={trendOption} height={320} />
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_340px]">
        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">客户需求分布</h2>
            <span className="text-xs text-slate-400">按类型分类</span>
          </div>
          <EChart option={pieOption} height={280} />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">待评估需求</h2>
          {pendingList.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">没有待评估的类型</p>
          ) : (
            <ul className="space-y-2.5">
              {pendingList.map(({ c, s }) => (
                <li key={c.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{c.name}</div>
                    <div className="text-xs text-slate-400">
                      {c.category} · {s.mentions} 次提及 · {s.customers} 个客户
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_STATUS_STYLE[c.support_status]}`}
                  >
                    {SUPPORT_STATUS_LABEL[c.support_status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">验证类型数据库</h2>
          <span className="text-xs text-slate-400">可直接修改支持状态 / 优先级 / 技术评估 / 产品状态</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">类型名称</th>
                <th className="px-3 py-3 font-medium">分类</th>
                <th className="px-3 py-3 text-right font-medium">提及</th>
                <th className="px-3 py-3 text-right font-medium">客户</th>
                <th className="px-3 py-3 text-right font-medium">投票</th>
                <th className="px-3 py-3 font-medium">支持状态</th>
                <th className="px-3 py-3 font-medium">需求优先级</th>
                <th className="px-3 py-3 font-medium">技术评估</th>
                <th className="px-3 py-3 font-medium">产品更新</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ c, s }) => (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 font-medium text-slate-900">{c.name}</td>
                  <td className="px-3 py-3 text-slate-500">{c.category}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{s.mentions}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{s.customers}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{s.votes}</td>
                  <td className="px-3 py-3">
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
                  </td>
                  <td className="px-3 py-3">
                    <select
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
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
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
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
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
