import { useMemo, useState } from 'react';
import CapabilityMatrixModal from '../components/CapabilityMatrixModal';
import CurrencyBar from '../components/CurrencyBar';
import Modal from '../components/Modal';
import TestLogModal from '../components/TestLogModal';
import VendorDetailModal from '../components/VendorDetailModal';
import VendorFormModal from '../components/VendorFormModal';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import {
  buildVendorInsights,
  convertPrice,
  formatPrice,
} from '../lib/intelligence';
import {
  REGION_LABEL,
  STABILITY_STATUS_LABEL,
  STABILITY_STATUS_STYLE,
  SUPPORT_LEVEL_STYLE,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUS_STYLE,
  type Vendor,
  type VendorRegion,
  type VendorStatus,
} from '../lib/types';

type SortKey = 'score' | 'unmet' | 'stability' | 'updated';

export default function Vendors() {
  const {
    categories,
    records,
    vendors,
    capabilities,
    tests,
    supplyMode,
    displayCurrency,
    usdToCny,
    setVendorArchived,
    resetBaselineData,
  } = useData();
  const { permissions } = useV3();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | VendorStatus>('');
  const [regionFilter, setRegionFilter] = useState<'' | VendorRegion>('');
  const [catFilter, setCatFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('score');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [capVendor, setCapVendor] = useState<Vendor | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [testVendorId, setTestVendorId] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<Vendor | null>(null);
  const [busy, setBusy] = useState(false);

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const activeVendors = useMemo(() => vendors.filter((v) => !v.is_archived), [vendors]);
  const archivedVendors = useMemo(() => vendors.filter((v) => v.is_archived), [vendors]);

  const insights = useMemo(
    () =>
      buildVendorInsights(
        activeVendors,
        capabilities,
        tests,
        records,
        displayCurrency,
        usdToCny,
      ),
    [activeVendors, capabilities, tests, records, displayCurrency, usdToCny],
  );

  const detailInsight = useMemo(
    () => insights.find((i) => i.vendor.id === detailId) ?? null,
    [insights, detailId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = insights.filter((vi) => {
      if (statusFilter && vi.vendor.status !== statusFilter) return false;
      if (regionFilter && vi.vendor.region !== regionFilter) return false;
      if (catFilter && !vi.coveredCategoryIds.has(catFilter)) return false;
      if (q) {
        const hay = [
          vi.vendor.name,
          vi.vendor.pros,
          vi.vendor.cons,
          vi.vendor.summary,
          vi.vendor.payment_methods,
          vi.vendor.contact_info,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'unmet') {
        return b.coveredUnmetDemands - a.coveredUnmetDemands || b.score.total - a.score.total;
      }
      if (sortBy === 'stability') {
        return (
          (b.avgSuccessRate ?? b.vendor.stability_score * 18) -
          (a.avgSuccessRate ?? a.vendor.stability_score * 18)
        );
      }
      if (sortBy === 'updated') {
        return b.vendor.updated_at.localeCompare(a.vendor.updated_at);
      }
      return b.score.total - a.score.total || b.coveredUnmetDemands - a.coveredUnmetDemands;
    });
    return list;
  }, [insights, statusFilter, regionFilter, catFilter, query, sortBy]);

  const statusCounts = useMemo(() => {
    const counts = { total: activeVendors.length, integrated: 0, recommended: 0, testing: 0 };
    for (const v of activeVendors) {
      if (v.status === 'integrated') counts.integrated += 1;
      else if (v.status === 'recommended') counts.recommended += 1;
      else if (v.status === 'testing') counts.testing += 1;
    }
    return counts;
  }, [activeVendors]);

  async function confirmArchive() {
    if (!archiving) return;
    setBusy(true);
    await setVendorArchived(archiving.id, true);
    setBusy(false);
    setArchiving(null);
  }

  async function restoreVendor(v: Vendor) {
    setBusy(true);
    await setVendorArchived(v.id, false);
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">上游平台库</h1>
          <p className="mt-1 text-sm text-slate-500">
            集中维护市场打码/解验证平台档案、能力报价矩阵与五维评估，自动联动公司真实需求
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CurrencyBar />
          {supplyMode === 'local' && permissions.canEditSupplyPricing && (
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => void resetBaselineData()}
              title="恢复默认 16 家已核验平台基线情报"
            >
              重置默认情报
            </button>
          )}
          {permissions.canEditSupplyPricing ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 3v10M3 8h10" strokeLinecap="round" />
              </svg>
              新增上游平台
            </button>
          ) : (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs text-slate-500">
              当前角色为只读视角（仅管理员/供应链调研可编辑平台与报价）
            </span>
          )}
        </div>
      </div>

      <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card p-4">
              <div className="text-xs text-slate-500">收录平台总数</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {statusCounts.total}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">已接入使用</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">
                {statusCounts.integrated}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">推荐引入</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-brand-600">
                {statusCounts.recommended}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-slate-500">测试评估中</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-violet-600">
                {statusCounts.testing}
              </div>
            </div>
          </div>

          {/* 筛选栏 */}
          <div className="card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="label" htmlFor="v-q">
                  搜索平台
                </label>
                <input
                  id="v-q"
                  className="input"
                  placeholder="平台名 / 支付方式 / 备注"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="v-fs">
                  引入状态
                </label>
                <select
                  id="v-fs"
                  className="input"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as '' | VendorStatus)}
                >
                  <option value="">全部状态</option>
                  {(Object.keys(VENDOR_STATUS_LABEL) as VendorStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {VENDOR_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="v-fr">
                  节点区域
                </label>
                <select
                  id="v-fr"
                  className="input"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as '' | VendorRegion)}
                >
                  <option value="">全部区域</option>
                  {(Object.keys(REGION_LABEL) as VendorRegion[]).map((r) => (
                    <option key={r} value={r}>
                      {REGION_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="v-fc">
                  支持验证码类型
                </label>
                <select
                  id="v-fc"
                  className="input"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                >
                  <option value="">不限类型</option>
                  {categories
                    .filter((c) => !c.is_deleted)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="v-sort">
                  排序方式
                </label>
                <select
                  id="v-sort"
                  className="input"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                >
                  <option value="score">按引入价值分由高到低</option>
                  <option value="unmet">按可补齐缺口需求优先</option>
                  <option value="stability">按实测稳定性优先</option>
                  <option value="updated">按最近更新时间</option>
                </select>
              </div>
            </div>
          </div>

          {/* 平台卡片列表 */}
          {filtered.length === 0 ? (
            <div className="card flex flex-col items-center justify-center gap-2 py-16 text-center">
              <div className="text-sm font-medium text-slate-700">
                {activeVendors.length === 0
                  ? '还没有收录任何上游验证码平台'
                  : '没有符合筛选条件的上游平台'}
              </div>
              <div className="text-xs text-slate-400">
                {activeVendors.length === 0
                  ? '点击右上角「新增上游平台」录入平台信息、报价与能力，系统将自动与公司需求进行匹配'
                  : '尝试放宽筛选条件或清除搜索关键字'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filtered.map((vi) => {
                const { vendor } = vi;
                return (
                  <article
                    key={vendor.id}
                    className="card flex flex-col justify-between p-5 transition hover:border-slate-300 hover:shadow-sm"
                  >
                    <div className="space-y-3.5">
                      {/* 顶部标题 + 状态 + 引入价值分 */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailId(vendor.id)}
                              className="truncate text-base font-semibold text-slate-900 hover:text-brand-600"
                            >
                              {vendor.name}
                            </button>
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${VENDOR_STATUS_STYLE[vendor.status]}`}
                            >
                              {VENDOR_STATUS_LABEL[vendor.status]}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">
                              {REGION_LABEL[vendor.region]}
                            </span>
                            {vendor.batch && (
                              <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700">
                                {vendor.batch}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                            {vendor.payment_methods && <span>结算：{vendor.payment_methods}</span>}
                            {vendor.website && (
                              <a
                                href={
                                  vendor.website.startsWith('http')
                                    ? vendor.website
                                    : `https://${vendor.website}`
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="text-brand-600 hover:underline"
                              >
                                官网 ↗
                              </a>
                            )}
                            {vendor.docs_url && (
                              <a
                                href={
                                  vendor.docs_url.startsWith('http')
                                    ? vendor.docs_url
                                    : `https://${vendor.docs_url}`
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="text-brand-600 hover:underline"
                              >
                                文档 ↗
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 rounded-xl bg-brand-50/70 px-3 py-1.5 text-right ring-1 ring-brand-600/15">
                          <div className="text-[10px] font-medium text-brand-700">引入价值分</div>
                          <div className="text-xl font-bold leading-tight tabular-nums text-brand-600">
                            {vi.score.total}
                          </div>
                        </div>
                      </div>

                      {/* 需求联动条 */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                        <div className="text-slate-600">
                          命中公司需求{' '}
                          <strong className="font-semibold text-slate-900">
                            {vi.coveredTotalDemands} 条
                          </strong>
                          <span className="text-slate-400"> ({vi.totalDemandCoveragePct}%)</span>
                          {vi.coveredUnmetDemands > 0 && (
                            <span className="ml-2 font-semibold text-rose-600">
                              含未满足 {vi.coveredUnmetDemands} 条
                            </span>
                          )}
                        </div>
                        <span className="font-medium text-brand-700">{vi.actionHint}</span>
                      </div>

                      {/* 核心指标四格 */}
                      <div className="grid grid-cols-4 gap-2 text-center text-xs">
                        <div className="rounded-lg border border-slate-100 bg-white px-2 py-2">
                          <div className="text-[11px] text-slate-400">均千次价</div>
                          <div className="mt-0.5 font-semibold tabular-nums text-slate-800">
                            {formatPrice(vi.avgConvertedPrice, displayCurrency)}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-white px-2 py-2">
                          <div className="text-[11px] text-slate-400">成功率(口径)</div>
                          <div className="mt-0.5 font-semibold tabular-nums text-slate-800">
                            {vi.avgSuccessRate !== null ? `官网 ${vi.avgSuccessRate}%` : '未公开'}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-white px-2 py-2">
                          <div className="text-[11px] text-slate-400">耗时(口径)</div>
                          <div className="mt-0.5 font-semibold tabular-nums text-slate-800">
                            {vi.avgLatencySec !== null ? `${vi.avgLatencySec}s` : '未公开'}
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-white px-2 py-2">
                          <div className="text-[11px] text-slate-400">最近稳定性</div>
                          <div className="mt-0.5">
                            {vi.latestStability ? (
                              <span
                                className={`inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${STABILITY_STATUS_STYLE[vi.latestStability]}`}
                              >
                                {STABILITY_STATUS_LABEL[vi.latestStability]}
                              </span>
                            ) : (
                              <span className="font-semibold text-slate-700">
                                评 {vendor.stability_score}/5
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 支持的能力标签 */}
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                          <span>支持能力与折算报价 ({vi.usableCapabilities.length} 类)</span>
                          <span>五维均分 {vi.avgRating} / 5</span>
                        </div>
                        {vi.usableCapabilities.length === 0 ? (
                          <div className="text-xs text-slate-400">
                            尚未配置支持的验证码类型与报价
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {vi.usableCapabilities.map((cap) => {
                              const conv = convertPrice(
                                cap.price_per_1k,
                                cap.currency,
                                displayCurrency,
                                usdToCny,
                              );
                              return (
                                <span
                                  key={cap.id}
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_LEVEL_STYLE[cap.support_level]}`}
                                  title={cap.note || undefined}
                                >
                                  <span>{categoryName.get(cap.category_id) ?? '未知'}</span>
                                  {conv !== null && (
                                    <span className="opacity-80">
                                      {formatPrice(conv, displayCurrency)}
                                    </span>
                                  )}
                                  {cap.success_rate !== null && (
                                    <span className="opacity-75">· {cap.success_rate}%</span>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {vendor.summary && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {vendor.summary}
                        </p>
                      )}
                    </div>

                    {/* 底部操作栏 */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setDetailId(vendor.id)}
                        className="text-xs font-medium text-brand-600 hover:underline"
                      >
                        查看详情与关联需求 →
                      </button>
                      <div className="flex items-center gap-1">
                        {permissions.canEditSupplyPricing && (
                          <button
                            type="button"
                            onClick={() => setCapVendor(vendor)}
                            className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                          >
                            能力与报价
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTestVendorId(vendor.id)}
                          className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          录实测
                        </button>
                        {permissions.canEditSupplyPricing && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(vendor);
                                setFormOpen(true);
                              }}
                              className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              编辑
                            </button>
                            <button
                              type="button"
                              onClick={() => setArchiving(vendor)}
                              className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              归档
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* 已归档平台折叠区 */}
          {archivedVendors.length > 0 && (
            <div className="card">
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-600"
              >
                <span>已归档的平台（{archivedVendors.length}）· 历史实测数据仍保留</span>
                <span className="text-slate-400">{showArchived ? '收起' : '展开'}</span>
              </button>
              {showArchived && (
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {archivedVendors.map((v) => (
                    <li key={v.id} className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-slate-500">
                        {v.name}
                        <span className="ml-2 text-xs text-slate-400">
                          {VENDOR_STATUS_LABEL[v.status]}
                        </span>
                      </span>
                      {permissions.canEditSupplyPricing && (
                        <button
                          type="button"
                          className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                          onClick={() => void restoreVendor(v)}
                          disabled={busy}
                        >
                          恢复启用
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
      </div>

      <VendorFormModal
        open={formOpen}
        vendor={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(saved) => {
          if (!editing) setCapVendor(saved);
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
        onClose={() => setDetailId(null)}
        onEdit={() => {
          if (!detailInsight) return;
          setEditing(detailInsight.vendor);
          setFormOpen(true);
        }}
        onConfigCapabilities={() => {
          if (!detailInsight) return;
          setCapVendor(detailInsight.vendor);
        }}
        onAddTest={() => {
          if (!detailInsight) return;
          setTestVendorId(detailInsight.vendor.id);
        }}
      />

      <TestLogModal
        open={Boolean(testVendorId)}
        testRow={null}
        defaultVendorId={testVendorId ?? ''}
        onClose={() => setTestVendorId(null)}
      />

      <Modal
        open={Boolean(archiving)}
        title="归档上游平台"
        onClose={() => setArchiving(null)}
        widthClass="max-w-md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setArchiving(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => void confirmArchive()}
              disabled={busy}
            >
              确认归档
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          确认归档平台「<span className="font-medium text-slate-900">{archiving?.name}</span>
          」？归档后该平台不再参与选型推荐和比价，历史能力与实测记录会保留，随时可在底部恢复。
        </p>
      </Modal>
    </div>
  );
}
