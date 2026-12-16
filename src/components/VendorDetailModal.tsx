import { useMemo, useState } from 'react';
import Modal from './Modal';
import { useData } from '../lib/store';
import {
  convertPrice,
  formatPrice,
  type VendorInsight,
} from '../lib/intelligence';
import {
  REGION_LABEL,
  RESULT_LABEL,
  RESULT_STYLE,
  STABILITY_STATUS_LABEL,
  STABILITY_STATUS_STYLE,
  SUPPORT_LEVEL_LABEL,
  SUPPORT_LEVEL_STYLE,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUS_STYLE,
  type VendorStatus,
} from '../lib/types';

type Tab = 'overview' | 'demands' | 'tests';

function ScoreBar({
  label,
  value,
  max,
  color = 'bg-brand-600',
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-slate-600">{label}</span>
        <span className="font-medium tabular-nums text-slate-900">
          {value} / {max}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function VendorDetailModal({
  open,
  insight,
  onClose,
  onEdit,
  onConfigCapabilities,
  onAddTest,
}: {
  open: boolean;
  insight: VendorInsight | null;
  onClose: () => void;
  onEdit: () => void;
  onConfigCapabilities: () => void;
  onAddTest: () => void;
}) {
  const { categories, records, tests, displayCurrency, usdToCny, updateVendorStatus } = useData();
  const [tab, setTab] = useState<Tab>('overview');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.is_deleted ? `${c.name}（已停用）` : c.name);
    return map;
  }, [categories]);

  const demandByCat = useMemo(() => {
    const map = new Map<string, { total: number; unmet: number }>();
    for (const r of records) {
      const cur = map.get(r.category_id) ?? { total: 0, unmet: 0 };
      cur.total += 1;
      if (r.result !== 'supported') cur.unmet += 1;
      map.set(r.category_id, cur);
    }
    return map;
  }, [records]);

  const matchedDemands = useMemo(() => {
    if (!insight) return [];
    return records
      .filter((r) => insight.coveredCategoryIds.has(r.category_id))
      .sort((a, b) => {
        const score = (res: string) => (res === 'unsupported' ? 0 : res === 'pending' ? 1 : 2);
        return score(a.result) - score(b.result) || b.record_date.localeCompare(a.record_date);
      });
  }, [insight, records]);

  const vendorTests = useMemo(() => {
    if (!insight) return [];
    return tests.filter((t) => t.vendor_id === insight.vendor.id);
  }, [insight, tests]);

  if (!insight) return null;
  const { vendor } = insight;

  async function changeStatus(nextStatus: VendorStatus) {
    setUpdatingStatus(true);
    await updateVendorStatus(vendor.id, nextStatus);
    setUpdatingStatus(false);
  }

  return (
    <Modal
      open={open}
      title={vendor.name}
      subtitle={`${REGION_LABEL[vendor.region]} · 引入价值分 ${insight.score.total}/100 · ${insight.actionHint}`}
      onClose={onClose}
      widthClass="max-w-4xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost text-xs" onClick={onEdit}>
              编辑基础档案
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={onConfigCapabilities}>
              维护能力与报价
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={onAddTest}>
              + 录入实测
            </button>
          </div>
          <button type="button" className="btn-primary text-xs" onClick={onClose}>
            完成
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* 顶部核心状态与四维价值分解 */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-3">
          <div className="flex flex-col justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">当前引入状态</div>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  className="input max-w-[160px] py-1.5 text-xs font-medium"
                  disabled={updatingStatus}
                  value={vendor.status}
                  onChange={(e) => void changeStatus(e.target.value as VendorStatus)}
                >
                  {(Object.keys(VENDOR_STATUS_LABEL) as VendorStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {VENDOR_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${VENDOR_STATUS_STYLE[vendor.status]}`}
                >
                  {VENDOR_STATUS_LABEL[vendor.status]}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {vendor.website && (
                <a
                  href={vendor.website.startsWith('http') ? vendor.website : `https://${vendor.website}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-600 hover:underline"
                >
                  访问官网 ↗
                </a>
              )}
              {vendor.docs_url && (
                <a
                  href={vendor.docs_url.startsWith('http') ? vendor.docs_url : `https://${vendor.docs_url}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-600 hover:underline"
                >
                  API / 价格文档 ↗
                </a>
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">引入价值分拆解</span>
              <span className="text-lg font-bold tabular-nums text-brand-600">
                {insight.score.total}
                <span className="ml-0.5 text-xs font-normal text-slate-400">/100</span>
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <ScoreBar label="需求匹配力（覆盖公司缺口）" value={insight.score.demandFit} max={40} color="bg-brand-600" />
              <ScoreBar label="稳定性与实测表现" value={insight.score.stability} max={25} color="bg-emerald-500" />
              <ScoreBar label="价格与性价比" value={insight.score.costValue} max={20} color="bg-amber-500" />
              <ScoreBar label="速度 / API / 售后" value={insight.score.developerExp} max={15} color="bg-violet-500" />
            </div>
          </div>
        </div>

        {/* 标签页切换 */}
        <div className="flex gap-1 border-b border-slate-200">
          {[
            { id: 'overview' as Tab, label: `档案与能力报价 (${insight.usableCapabilities.length})` },
            {
              id: 'demands' as Tab,
              label: `可覆盖需求 (${matchedDemands.length} · 未满足 ${insight.coveredUnmetDemands})`,
            },
            { id: 'tests' as Tab, label: `实测稳定性日志 (${vendorTests.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3.5 py-2 text-sm font-medium transition ${
                tab === t.id
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-400">结算方式 / 最低充值</div>
                <div className="mt-1 font-medium text-slate-800">
                  {vendor.payment_methods || '未公开'}
                </div>
                {vendor.min_topup && (
                  <div className="mt-1 text-[11px] text-slate-500">最低充值：{vendor.min_topup}</div>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-400">商务 / 免费测试</div>
                <div className="mt-1 font-medium text-slate-800">
                  {vendor.contact_info || '未公开'}
                </div>
                {vendor.free_trial && (
                  <div className="mt-1 text-[11px] text-slate-500">试用：{vendor.free_trial}</div>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-400">并发 / 大陆直连</div>
                <div className="mt-1 font-medium text-slate-800">
                  {vendor.cn_direct || '未声明'}
                </div>
                {vendor.concurrency && (
                  <div className="mt-1 text-[11px] text-slate-500">{vendor.concurrency}</div>
                )}
              </div>
            </div>

            {(vendor.billing_refund || vendor.discount_policy) && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                {vendor.billing_refund && (
                  <div className="rounded-lg bg-amber-50/50 p-3 ring-1 ring-amber-600/15">
                    <div className="font-semibold text-amber-900">计费与退款口径</div>
                    <p className="mt-1 text-slate-700">{vendor.billing_refund}</p>
                  </div>
                )}
                {vendor.discount_policy && (
                  <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
                    <div className="font-semibold text-slate-800">量级折扣 / 返利政策</div>
                    <p className="mt-1 text-slate-700">{vendor.discount_policy}</p>
                  </div>
                )}
              </div>
            )}

            {(vendor.pros || vendor.cons || vendor.summary) && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                {vendor.pros && (
                  <div className="rounded-lg bg-emerald-50/60 p-3 ring-1 ring-emerald-600/15">
                    <div className="font-semibold text-emerald-800">核心优势</div>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{vendor.pros}</p>
                  </div>
                )}
                {vendor.cons && (
                  <div className="rounded-lg bg-rose-50/60 p-3 ring-1 ring-rose-600/15">
                    <div className="font-semibold text-rose-800">短板 / 风险</div>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{vendor.cons}</p>
                  </div>
                )}
                {vendor.summary && (
                  <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 sm:col-span-2">
                    <div className="font-semibold text-slate-800">选型结论与备注</div>
                    <p className="mt-1 whitespace-pre-wrap text-slate-600">{vendor.summary}</p>
                  </div>
                )}
              </div>
            )}

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">支持类型 & TaskType</th>
                      <th className="px-3 py-2 font-medium">支持程度</th>
                      <th className="px-3 py-2 font-medium">官方千次价</th>
                      <th className="px-3 py-2 font-medium">成功率 / 耗时</th>
                      <th className="px-3 py-2 font-medium">返回与代理要求</th>
                      <th className="px-3 py-2 font-medium">关联需求</th>
                      <th className="px-3 py-2 font-medium">证据 / 备注</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {insight.capabilities.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                          暂未配置支持的能力与报价，点击左下角「维护能力与报价」快速添加
                        </td>
                      </tr>
                    ) : (
                      insight.capabilities.map((cap) => {
                        const d = demandByCat.get(cap.category_id) ?? { total: 0, unmet: 0 };
                        const conv = convertPrice(
                          cap.price_per_1k,
                          cap.currency,
                          displayCurrency,
                          usdToCny,
                        );
                        return (
                          <tr key={cap.id} className="align-top">
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-slate-900">
                                {categoryName.get(cap.category_id) ?? '未知类型'}
                              </div>
                              {cap.task_type && (
                                <div className="mt-0.5 text-[10px] text-slate-500">
                                  {cap.task_type}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_LEVEL_STYLE[cap.support_level]}`}
                              >
                                {SUPPORT_LEVEL_LABEL[cap.support_level]}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 tabular-nums text-slate-800">
                              <div className="font-medium">{formatPrice(conv, displayCurrency)}</div>
                              {cap.pricing_note ? (
                                <div className="mt-0.5 max-w-[150px] text-[10px] text-slate-400">
                                  {cap.pricing_note}
                                </div>
                              ) : (
                                cap.price_per_1k !== null &&
                                cap.currency !== displayCurrency && (
                                  <div className="text-[10px] text-slate-400">
                                    原价 {formatPrice(cap.price_per_1k, cap.currency)}
                                  </div>
                                )
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">
                              <div>
                                {cap.success_rate !== null
                                  ? `${cap.success_rate}%${cap.metric_source === 'official' ? ' (官网)' : ''}`
                                  : '未公开'}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {cap.avg_latency_sec !== null ? `${cap.avg_latency_sec}s` : '耗时未公开'}
                              </div>
                            </td>
                            <td className="max-w-[160px] px-3 py-2.5 text-[11px] text-slate-600">
                              <div>{cap.return_format || '—'}</div>
                              {cap.proxy_requirement && (
                                <div className="mt-0.5 text-[10px] text-slate-400">
                                  {cap.proxy_requirement}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                              <span className="text-slate-600">{d.total} 条</span>
                              {d.unmet > 0 && (
                                <span className="ml-1 font-medium text-rose-600">
                                  ({d.unmet}未解)
                                </span>
                              )}
                            </td>
                            <td className="max-w-[160px] px-3 py-2.5 text-[11px] text-slate-500">
                              <div>{cap.note || '—'}</div>
                              {cap.evidence_source && (
                                <div className="mt-0.5 truncate text-[10px] text-slate-400" title={cap.evidence_source}>
                                  证据：{cap.evidence_source}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'demands' && (
          <div className="max-h-[45vh] overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">日期</th>
                  <th className="px-3 py-2 font-medium">客户账号</th>
                  <th className="px-3 py-2 font-medium">验证码类型</th>
                  <th className="px-3 py-2 font-medium">处理结果</th>
                  <th className="px-3 py-2 font-medium">需求描述</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matchedDemands.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-slate-400">
                      当前还没有命中该平台支持类型的客户需求记录
                    </td>
                  </tr>
                ) : (
                  matchedDemands.slice(0, 60).map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-500">{r.record_date}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">
                        {r.customer_account || '无账号'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                        {categoryName.get(r.category_id) ?? '未知'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${RESULT_STYLE[r.result]}`}
                        >
                          {RESULT_LABEL[r.result]}
                        </span>
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2 text-slate-500" title={r.description}>
                        {r.description || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'tests' && (
          <div className="max-h-[45vh] overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">日期</th>
                  <th className="px-3 py-2 font-medium">测试类型</th>
                  <th className="px-3 py-2 font-medium">状态</th>
                  <th className="px-3 py-2 font-medium">成功率</th>
                  <th className="px-3 py-2 font-medium">耗时</th>
                  <th className="px-3 py-2 font-medium">样本量</th>
                  <th className="px-3 py-2 font-medium">测试结论</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendorTests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                      暂无实测记录，点击左下角「+ 录入实测」记录稳定性表现
                    </td>
                  </tr>
                ) : (
                  vendorTests.map((t) => (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-600">{t.test_date}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-800">
                        {t.category_id ? categoryName.get(t.category_id) ?? '未知' : '综合测试'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STABILITY_STATUS_STYLE[t.stability_status]}`}
                        >
                          {STABILITY_STATUS_LABEL[t.stability_status]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-800">
                        {t.success_rate !== null ? `${t.success_rate}%` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-700">
                        {t.avg_latency_sec !== null ? `${t.avg_latency_sec}s` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-500">
                        {t.sample_size ?? '—'}
                      </td>
                      <td className="max-w-[240px] truncate px-3 py-2 text-slate-500" title={t.summary}>
                        {t.summary || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}
