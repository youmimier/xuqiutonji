import { useMemo, useState } from 'react';
import EChart from '../components/EChart';
import Modal from '../components/Modal';
import SupplySetupBanner from '../components/SupplySetupBanner';
import TestLogModal from '../components/TestLogModal';
import { supabase } from '../lib/supabase';
import { useData } from '../lib/store';
import {
  STABILITY_STATUS_LABEL,
  STABILITY_STATUS_STYLE,
  type StabilityStatus,
  type VendorTest,
} from '../lib/types';

const PALETTE = ['#2563eb', '#10b981', '#f97316', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899'];

export default function Benchmarks() {
  const { vendors, categories, tests, supplyReady, supplyError, refresh } = useData();

  const [vendorFilter, setVendorFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | StabilityStatus>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VendorTest | null>(null);
  const [deleting, setDeleting] = useState<VendorTest | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const vendorName = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of vendors) map.set(v.id, v.is_archived ? `${v.name}（已归档）` : v.name);
    return map;
  }, [vendors]);

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.is_deleted ? `${c.name}（已停用）` : c.name);
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    return tests.filter((t) => {
      if (vendorFilter && t.vendor_id !== vendorFilter) return false;
      if (catFilter && t.category_id !== catFilter) return false;
      if (statusFilter && t.stability_status !== statusFilter) return false;
      return true;
    });
  }, [tests, vendorFilter, catFilter, statusFilter]);

  const kpis = useMemo(() => {
    const srVals = filtered.map((t) => t.success_rate).filter((n): n is number => n !== null);
    const latVals = filtered.map((t) => t.avg_latency_sec).filter((n): n is number => n !== null);
    const alertCount = filtered.filter(
      (t) => t.stability_status !== 'stable',
    ).length;
    return {
      total: filtered.length,
      avgSr:
        srVals.length > 0
          ? (srVals.reduce((a, b) => a + b, 0) / srVals.length).toFixed(1)
          : null,
      avgLat:
        latVals.length > 0
          ? (latVals.reduce((a, b) => a + b, 0) / latVals.length).toFixed(1)
          : null,
      alertCount,
    };
  }, [filtered]);

  // 图表 1：各平台实测平均成功率 vs 平均耗时对比
  const compareChartOption = useMemo(() => {
    const agg = new Map<
      string,
      { name: string; srSum: number; srCnt: number; latSum: number; latCnt: number }
    >();
    for (const t of filtered) {
      const name = vendorName.get(t.vendor_id) ?? '未知平台';
      const cur = agg.get(t.vendor_id) ?? { name, srSum: 0, srCnt: 0, latSum: 0, latCnt: 0 };
      if (t.success_rate !== null) {
        cur.srSum += t.success_rate;
        cur.srCnt += 1;
      }
      if (t.avg_latency_sec !== null) {
        cur.latSum += t.avg_latency_sec;
        cur.latCnt += 1;
      }
      agg.set(t.vendor_id, cur);
    }

    const items = [...agg.values()]
      .filter((x) => x.srCnt > 0 || x.latCnt > 0)
      .sort((a, b) => {
        const srA = a.srCnt ? a.srSum / a.srCnt : 0;
        const srB = b.srCnt ? b.srSum / b.srCnt : 0;
        return srB - srA;
      });

    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: {
        bottom: 0,
        textStyle: { color: '#64748b', fontSize: 11 },
      },
      grid: { left: 12, right: 20, top: 20, bottom: 36, containLabel: true },
      xAxis: {
        type: 'category',
        data: items.map((i) => i.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#475569', interval: 0, rotate: items.length > 5 ? 18 : 0 },
      },
      yAxis: [
        {
          type: 'value',
          name: '成功率 %',
          min: 0,
          max: 100,
          nameTextStyle: { color: '#64748b', fontSize: 11 },
          axisLabel: { color: '#64748b' },
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        {
          type: 'value',
          name: '耗时 (s)',
          min: 0,
          nameTextStyle: { color: '#64748b', fontSize: 11 },
          axisLabel: { color: '#64748b' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '平均成功率 (%)',
          type: 'bar',
          barMaxWidth: 28,
          itemStyle: { color: '#2563eb', borderRadius: [4, 4, 0, 0] },
          data: items.map((i) => (i.srCnt ? Number((i.srSum / i.srCnt).toFixed(1)) : null)),
        },
        {
          name: '平均耗时 (秒)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          itemStyle: { color: '#f97316' },
          lineStyle: { width: 2 },
          data: items.map((i) => (i.latCnt ? Number((i.latSum / i.latCnt).toFixed(1)) : null)),
        },
      ],
    };
  }, [filtered, vendorName]);

  // 图表 2：成功率随日期变化趋势（按平台折线）
  const trendChartOption = useMemo(() => {
    const withSr = filtered.filter((t) => t.success_rate !== null);
    const dates = [...new Set(withSr.map((t) => t.test_date))].sort();
    const vendorIds = [...new Set(withSr.map((t) => t.vendor_id))].slice(0, 7);

    const series = vendorIds.map((vid, idx) => {
      const byDate = new Map<string, number[]>();
      for (const t of withSr) {
        if (t.vendor_id !== vid || t.success_rate === null) continue;
        const arr = byDate.get(t.test_date) ?? [];
        arr.push(t.success_rate);
        byDate.set(t.test_date, arr);
      }
      return {
        name: vendorName.get(vid) ?? '未知',
        type: 'line',
        connectNulls: true,
        smooth: true,
        symbolSize: 6,
        itemStyle: { color: PALETTE[idx % PALETTE.length] },
        data: dates.map((d) => {
          const arr = byDate.get(d);
          if (!arr || arr.length === 0) return null;
          return Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1));
        }),
      };
    });

    return {
      tooltip: { trigger: 'axis' },
      legend: {
        bottom: 0,
        type: 'scroll',
        textStyle: { color: '#64748b', fontSize: 11 },
      },
      grid: { left: 12, right: 16, top: 20, bottom: 36, containLabel: true },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#64748b' },
      },
      yAxis: {
        type: 'value',
        name: '成功率 %',
        min: (v: { min: number }) => Math.max(0, Math.floor((v.min - 5) / 5) * 5),
        max: 100,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLabel: { color: '#64748b' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series,
    };
  }, [filtered, vendorName]);

  const hasChartData = useMemo(
    () => filtered.some((t) => t.success_rate !== null || t.avg_latency_sec !== null),
    [filtered],
  );

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    await supabase.from('vendor_tests').delete().eq('id', deleting.id);
    setDeleteBusy(false);
    setDeleting(null);
    void refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">实测稳定性追踪</h1>
          <p className="mt-1 text-sm text-slate-500">
            持续记录各上游平台在不同验证码上的压测成功率、响应耗时与波动故障，用实测数据支撑选型
          </p>
        </div>
        {supplyReady && (
          <button
            type="button"
            className="btn-primary"
            disabled={vendors.filter((v) => !v.is_archived).length === 0}
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 3v10M3 8h10" strokeLinecap="round" />
            </svg>
            录入实测记录
          </button>
        )}
      </div>

      {!supplyReady && <SupplySetupBanner />}
      {supplyError && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
          {supplyError}
        </div>
      )}

      {supplyReady && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card p-4">
              <div className="text-xs text-slate-500">实测记录数</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {kpis.total}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">平均实测成功率</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-brand-600">
                {kpis.avgSr !== null ? `${kpis.avgSr}%` : '—'}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">平均识别耗时</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {kpis.avgLat !== null ? `${kpis.avgLat}s` : '—'}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">波动 / 降级 / 故障</div>
              <div
                className={`mt-1 text-2xl font-semibold tabular-nums ${
                  kpis.alertCount > 0 ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                {kpis.alertCount}
              </div>
            </div>
          </div>

          <div className="card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="b-v">
                  上游平台
                </label>
                <select
                  id="b-v"
                  className="input"
                  value={vendorFilter}
                  onChange={(e) => setVendorFilter(e.target.value)}
                >
                  <option value="">全部平台</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.is_archived ? '（已归档）' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="b-c">
                  测试验证码类型
                </label>
                <select
                  id="b-c"
                  className="input"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                >
                  <option value="">全部类型</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.is_deleted ? '（已停用）' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="b-s">
                  稳定性状态
                </label>
                <select
                  id="b-s"
                  className="input"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as '' | StabilityStatus)}
                >
                  <option value="">全部状态</option>
                  {(Object.keys(STABILITY_STATUS_LABEL) as StabilityStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {STABILITY_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {hasChartData && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <section className="card p-5">
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">各平台成功率与耗时对比</h2>
                  <span className="text-xs text-slate-400">柱状=成功率 · 折线=耗时</span>
                </div>
                <EChart option={compareChartOption} height={300} />
              </section>
              <section className="card p-5">
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">实测成功率趋势</h2>
                  <span className="text-xs text-slate-400">按测试日期</span>
                </div>
                <EChart option={trendChartOption} height={300} />
              </section>
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">日期</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">上游平台</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">测试类型</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">稳定性状态</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">成功率</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">平均耗时</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">样本量</th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">测试人</th>
                    <th className="px-4 py-3 font-medium">现象与结论</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-16 text-center text-slate-400">
                        {tests.length === 0
                          ? '暂无实测记录，先在「上游平台库」新增平台后即可录入压测稳定性数据'
                          : '没有符合筛选条件的实测记录'}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((t) => (
                      <tr key={t.id} className="align-top hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{t.test_date}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                          {vendorName.get(t.vendor_id) ?? '未知平台'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                            {t.category_id ? categoryName.get(t.category_id) ?? '未知' : '综合测试'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STABILITY_STATUS_STYLE[t.stability_status]}`}
                          >
                            {STABILITY_STATUS_LABEL[t.stability_status]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-slate-900">
                          {t.success_rate !== null ? `${t.success_rate}%` : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
                          {t.avg_latency_sec !== null ? `${t.avg_latency_sec}s` : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-500">
                          {t.sample_size ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                          {t.tester || '—'}
                        </td>
                        <td className="max-w-[260px] px-4 py-3 text-slate-600">
                          <div className="line-clamp-2" title={t.summary}>
                            {t.summary || '—'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(t);
                              setModalOpen(true);
                            }}
                            className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(t)}
                            className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                          >
                            删除
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <TestLogModal
        open={modalOpen}
        testRow={editing}
        defaultVendorId={vendorFilter}
        defaultCategoryId={catFilter}
        onClose={() => setModalOpen(false)}
      />

      <Modal
        open={Boolean(deleting)}
        title="删除实测记录"
        onClose={() => setDeleting(null)}
        widthClass="max-w-md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDeleting(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => void confirmDelete()}
              disabled={deleteBusy}
            >
              {deleteBusy ? '删除中…' : '确认删除'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          确认删除{' '}
          <span className="font-medium text-slate-900">
            {deleting ? vendorName.get(deleting.vendor_id) ?? '该平台' : ''}
          </span>{' '}
          于 {deleting?.test_date} 的实测记录？删除后无法恢复。
        </p>
      </Modal>
    </div>
  );
}
