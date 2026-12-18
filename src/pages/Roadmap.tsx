import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/Modal';
import { todayISO } from '../lib/supabase';
import { useData } from '../lib/store';
import { buildCategoryInsights } from '../lib/intelligence';
import { buildTypeStats, emptyStats } from '../lib/radar';
import { computePriorityScore, useV3 } from '../lib/v3Store';
import {
  ROADMAP_ACTIVE_FLOW,
  ROADMAP_CLOSED_FLOW,
  ROADMAP_STATUS_LABEL,
  ROADMAP_STATUS_STYLE,
  type RoadmapInput,
  type RoadmapItem,
  type RoadmapPriority,
  type RoadmapStatus,
} from '../lib/v3Types';

type ViewTab = 'board' | 'decisions' | 'audits';

const PRIORITY_BADGE: Record<RoadmapPriority, { label: string; style: string }> = {
  p0: { label: 'P0 最高', style: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
  p1: { label: 'P1 重点', style: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  p2: { label: 'P2 常规', style: 'bg-blue-50 text-blue-700 ring-blue-600/20' },
  pending: { label: '待评估', style: 'bg-slate-100 text-slate-500 ring-slate-300/60' },
};

const ALL_STATUSES: RoadmapStatus[] = [...ROADMAP_ACTIVE_FLOW, ...ROADMAP_CLOSED_FLOW];

export default function Roadmap() {
  const { categories, records, votes, vendors, capabilities, displayCurrency, usdToCny } = useData();
  const { roadmap, decisions, audits, permissions, upsertRoadmapItem, transitionRoadmapStatus } = useV3();

  const [view, setView] = useState<ViewTab>('board');
  const [statusFilter, setStatusFilter] = useState<'' | RoadmapStatus>('');
  const [onlyDemanded, setOnlyDemanded] = useState(true);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  const [form, setForm] = useState<RoadmapInput>({
    category_id: '',
    status: 'evaluating',
    priority: 'pending',
    commercial_score: null,
    feasibility_score: null,
    tech_assessment: '',
    solution_approach: '',
    owner: '',
    target_version: '',
    eta_date: null,
    launched_version: '',
    launched_at: null,
    decision_maker: '',
    decision_reason: '',
  });
  const [commDraft, setCommDraft] = useState('');
  const [feasDraft, setFeasDraft] = useState('');

  const activeCategories = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);
  const categoryName = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const typeStats = useMemo(() => buildTypeStats(records, votes), [records, votes]);

  const supplyMap = useMemo(() => {
    const activeVendors = vendors.filter((v) => !v.is_archived && v.status !== 'rejected');
    const insights = buildCategoryInsights(
      categories,
      records,
      activeVendors,
      capabilities,
      displayCurrency,
      usdToCny,
    );
    return new Map(insights.map((i) => [i.category.id, i]));
  }, [categories, records, vendors, capabilities, displayCurrency, usdToCny]);

  const roadmapByCat = useMemo(
    () => new Map<string, RoadmapItem>(roadmap.map((r) => [r.category_id, r])),
    [roadmap],
  );

  const rows = useMemo(() => {
    const list = activeCategories
      .map((cat) => {
        const stats = typeStats.get(cat.id) ?? emptyStats();
        const item = roadmapByCat.get(cat.id);
        const score = computePriorityScore(cat.id, records, item);
        const supply = supplyMap.get(cat.id);
        const status: RoadmapStatus = item?.status ?? 'evaluating';
        const priority: RoadmapPriority = item?.priority ?? 'pending';
        return { cat, stats, item, score, supply, status, priority };
      })
      .filter((r) => {
        if (onlyDemanded && r.stats.mentions === 0 && !r.item) return false;
        if (statusFilter && r.status !== statusFilter) return false;
        return true;
      });

    list.sort((a, b) => {
      const sa = a.score.total ?? -1;
      const sb = b.score.total ?? -1;
      if (sb !== sa) return sb - sa;
      return b.stats.mentions - a.stats.mentions;
    });
    return list;
  }, [activeCategories, typeStats, roadmapByCat, records, supplyMap, onlyDemanded, statusFilter]);

  const stageCounts = useMemo(() => {
    const m: Record<RoadmapStatus, number> = {
      evaluating: 0,
      tech_verify: 0,
      decided: 0,
      scheduled: 0,
      in_progress: 0,
      launched: 0,
      deferred: 0,
      wont_do: 0,
      cancelled: 0,
    };
    for (const c of activeCategories) {
      const s = typeStats.get(c.id)?.mentions ?? 0;
      const item = roadmapByCat.get(c.id);
      if (onlyDemanded && s === 0 && !item) continue;
      m[item?.status ?? 'evaluating'] += 1;
    }
    return m;
  }, [activeCategories, typeStats, roadmapByCat, onlyDemanded]);

  function openEditor(catId: string) {
    const existing = roadmapByCat.get(catId);
    setEditingCatId(catId);
    if (existing) {
      const { id: _id, created_at: _c, updated_at: _u, ...rest } = existing;
      setForm(rest);
      setCommDraft(existing.commercial_score !== null ? String(existing.commercial_score) : '');
      setFeasDraft(existing.feasibility_score !== null ? String(existing.feasibility_score) : '');
    } else {
      setForm({
        category_id: catId,
        status: 'evaluating',
        priority: 'pending',
        commercial_score: null,
        feasibility_score: null,
        tech_assessment: '',
        solution_approach: '',
        owner: '',
        target_version: '',
        eta_date: null,
        launched_version: '',
        launched_at: null,
        decision_maker: '',
        decision_reason: '',
      });
      setCommDraft('');
      setFeasDraft('');
    }
  }

  function onSave(e: FormEvent) {
    e.preventDefault();
    if (!editingCatId) return;
    const parseScore = (s: string): number | null => {
      if (!s.trim()) return null;
      const n = Number(s);
      if (!Number.isFinite(n)) return null;
      return Math.max(0, Math.min(100, Math.round(n)));
    };
    const next: RoadmapInput = {
      ...form,
      category_id: editingCatId,
      commercial_score: parseScore(commDraft),
      feasibility_score: parseScore(feasDraft),
      tech_assessment: form.tech_assessment.trim(),
      solution_approach: form.solution_approach.trim(),
      owner: form.owner.trim(),
      target_version: form.target_version.trim(),
      launched_version: form.launched_version.trim(),
      launched_at:
        form.status === 'launched' ? form.launched_at || todayISO() : form.launched_at,
      decision_maker: form.decision_maker.trim() || '产品经理',
      decision_reason: form.decision_reason.trim(),
    };
    upsertRoadmapItem(next, next.decision_maker);
    setEditingCatId(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">产品决策与路线图</h1>
          <p className="mt-1 text-sm text-slate-500">
            追踪每类验证码从「待评估 → 技术验证 → 已决策 → 开发排期 → 开发中 → 已上线」的全周期状态、评分与决策历史
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {[
            { id: 'board' as ViewTab, label: `规划工作台 (${rows.length})` },
            { id: 'decisions' as ViewTab, label: `决策历史 (${decisions.length})` },
            { id: 'audits' as ViewTab, label: `操作审计 (${audits.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                view === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {view === 'board' && (
        <>
          {/* 6 阶段主流程状态卡 */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ROADMAP_ACTIVE_FLOW.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter((cur) => (cur === st ? '' : st))}
                className={`card p-3.5 text-left transition ${
                  statusFilter === st ? 'border-slate-900 ring-1 ring-slate-900' : 'hover:border-slate-300'
                }`}
              >
                <div className="text-xs text-slate-500">{ROADMAP_STATUS_LABEL[st]}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                  {stageCounts[st]}
                </div>
              </button>
            ))}
          </div>

          <div className="card flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500">优先级评分公式：</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                需求强度 30% + 增长趋势 25% + 商业价值 25% + 技术可行性 20%
              </span>
              <span className="text-slate-400">（缺商业/技术分严格显示「待评估」，不默认高分）</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                className="input w-auto py-1 text-xs"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as '' | RoadmapStatus)}
              >
                <option value="">全部状态</option>
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ROADMAP_STATUS_LABEL[s]}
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
                仅看有需求或已规划类型
              </label>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">验证类型</th>
                    <th className="px-3 py-3 font-medium">需求 / 独立客户</th>
                    <th className="px-3 py-3 font-medium">综合优先级分</th>
                    <th className="px-3 py-3 font-medium">优先级</th>
                    <th className="px-3 py-3 font-medium">路线图状态</th>
                    <th className="px-3 py-3 font-medium">实现方案 / 上游</th>
                    <th className="px-3 py-3 font-medium">负责人 / 版本</th>
                    <th className="px-3 py-3 font-medium">决策原因</th>
                    <th className="px-4 py-3 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map(({ cat, stats, item, score, supply, status, priority }) => (
                    <tr key={cat.id} className="align-top hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3">
                        <Link
                          to={`/sourcing?category=${cat.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-brand-600 hover:underline"
                        >
                          {cat.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                        <div className="font-semibold text-slate-900">{stats.mentions} 条</div>
                        <div className="text-[11px] text-slate-400">{stats.customers} 独立客户</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                        {score.total !== null ? (
                          <div>
                            <span className="text-sm font-bold text-brand-600">{score.total}</span>
                            <span className="text-[10px] text-slate-400">/100</span>
                            <div className="text-[10px] text-slate-400">
                              需{score.demandStrength} 增{score.growthTrend} 商{score.commercialValue} 技
                              {score.techFeasibility}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">
                              待评估
                            </span>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              需{score.demandStrength} · 增{score.growthTrend}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${PRIORITY_BADGE[priority].style}`}
                        >
                          {PRIORITY_BADGE[priority].label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <select
                          disabled={!permissions.canEditRoadmap}
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset outline-none disabled:cursor-not-allowed disabled:opacity-80 ${ROADMAP_STATUS_STYLE[status]}`}
                          value={status}
                          title={
                            permissions.canEditRoadmap
                              ? '切换路线图状态'
                              : '当前角色为只读视角，仅管理员/管理层/产品经理/技术研发可调整'
                          }
                          onChange={(e) =>
                            transitionRoadmapStatus(
                              cat.id,
                              e.target.value as RoadmapStatus,
                              '产品经理',
                              `快捷流转至 ${ROADMAP_STATUS_LABEL[e.target.value as RoadmapStatus]}`,
                            )
                          }
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {ROADMAP_STATUS_LABEL[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="max-w-[180px] px-3 py-3 text-slate-600">
                        <div>{item?.solution_approach || '未定方案'}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          上游 {supply?.usableCapabilities.length ?? 0} 家
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                        <div>{item?.owner || '未指派'}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {status === 'launched' && item?.launched_version
                            ? `已发 ${item.launched_version}${item.launched_at ? ` (${item.launched_at})` : ''}`
                            : item?.target_version
                              ? `计划 ${item.target_version}`
                              : '—'}
                        </div>
                      </td>
                      <td className="max-w-[200px] px-3 py-3 text-slate-500">
                        <div className="line-clamp-2" title={item?.decision_reason}>
                          {item?.decision_reason || item?.tech_assessment || '—'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {permissions.canEditRoadmap ? (
                          <button
                            type="button"
                            onClick={() => openEditor(cat.id)}
                            className="rounded px-2.5 py-1 font-medium text-brand-600 hover:bg-brand-50"
                          >
                            评估 / 决策
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">只读</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {view === 'decisions' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">时间</th>
                  <th className="px-3 py-3 font-medium">验证类型</th>
                  <th className="px-3 py-3 font-medium">状态流转</th>
                  <th className="px-3 py-3 font-medium">决策人</th>
                  <th className="px-4 py-3 font-medium">决策原因</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {decisions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-14 text-center text-slate-400">
                      暂无决策历史；在「规划工作台」修改状态或保存评估后将自动记录决策日志
                    </td>
                  </tr>
                ) : (
                  decisions.map((d) => (
                    <tr key={d.id}>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-500">
                        {d.created_at.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-900">
                        {categoryName.get(d.category_id) ?? '未知类型'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                        {ROADMAP_STATUS_LABEL[d.from_status as RoadmapStatus] ?? d.from_status} →{' '}
                        <strong>
                          {ROADMAP_STATUS_LABEL[d.to_status as RoadmapStatus] ?? d.to_status}
                        </strong>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                        {d.decision_maker || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{d.reason || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'audits' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">时间</th>
                  <th className="px-3 py-3 font-medium">模块</th>
                  <th className="px-3 py-3 font-medium">对象</th>
                  <th className="px-3 py-3 font-medium">操作</th>
                  <th className="px-3 py-3 font-medium">操作人</th>
                  <th className="px-4 py-3 font-medium">详情</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-14 text-center text-slate-400">
                      暂无操作审计日志
                    </td>
                  </tr>
                ) : (
                  audits.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-500">
                        {a.created_at.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                          {a.entity_type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-900">
                        {a.entity_name}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">{a.action}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                        {a.actor || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{a.detail || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 决策评估弹窗 */}
      <Modal
        open={Boolean(editingCatId)}
        title={`评估与决策 · ${editingCatId ? categoryName.get(editingCatId) ?? '' : ''}`}
        subtitle="保存后自动写入决策历史与操作审计日志"
        onClose={() => setEditingCatId(null)}
        widthClass="max-w-2xl"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setEditingCatId(null)}>
              取消
            </button>
            <button type="submit" form="roadmap-form" className="btn-primary">
              保存决策
            </button>
          </>
        }
      >
        <form id="roadmap-form" onSubmit={onSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">路线图状态</label>
              <select
                className="input"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as RoadmapStatus }))}
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ROADMAP_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">优先级</label>
              <select
                className="input"
                value={form.priority}
                onChange={(e) =>
                  setForm((p) => ({ ...p, priority: e.target.value as RoadmapPriority }))
                }
              >
                {(Object.keys(PRIORITY_BADGE) as RoadmapPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_BADGE[p].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">商业价值评分（0–100，留空=待评估）</label>
              <input
                type="number"
                min="0"
                max="100"
                className="input"
                placeholder="未评估请留空"
                value={commDraft}
                onChange={(e) => setCommDraft(e.target.value)}
              />
            </div>
            <div>
              <label className="label">技术可行性评分（0–100，留空=待评估）</label>
              <input
                type="number"
                min="0"
                max="100"
                className="input"
                placeholder="未评估请留空"
                value={feasDraft}
                onChange={(e) => setFeasDraft(e.target.value)}
              />
            </div>
            <div>
              <label className="label">实现方案</label>
              <input
                className="input"
                placeholder="例如：采购 CapMonster 主力 + 云码降本 / 暂不投入"
                value={form.solution_approach}
                onChange={(e) => setForm((p) => ({ ...p, solution_approach: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">负责人</label>
              <input
                className="input"
                placeholder="研发或产品负责人"
                value={form.owner}
                onChange={(e) => setForm((p) => ({ ...p, owner: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">计划版本</label>
              <input
                className="input"
                placeholder="例如 v3.1.0"
                value={form.target_version}
                onChange={(e) => setForm((p) => ({ ...p, target_version: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">决策人</label>
              <input
                className="input"
                placeholder="姓名 / 角色"
                value={form.decision_maker}
                onChange={(e) => setForm((p) => ({ ...p, decision_maker: e.target.value }))}
              />
            </div>
            {form.status === 'launched' && (
              <>
                <div>
                  <label className="label">实际发版版本号</label>
                  <input
                    className="input"
                    placeholder="例如 v3.0.5"
                    value={form.launched_version}
                    onChange={(e) => setForm((p) => ({ ...p, launched_version: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">实际上线日期</label>
                  <input
                    type="date"
                    className="input"
                    value={form.launched_at ?? ''}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, launched_at: e.target.value || null }))
                    }
                  />
                </div>
              </>
            )}
          </div>

          <div>
            <label className="label">技术评估结论</label>
            <textarea
              rows={2}
              className="input resize-y"
              placeholder="上游接口可用性、代理/指纹约束、自研成本与风险"
              value={form.tech_assessment}
              onChange={(e) => setForm((p) => ({ ...p, tech_assessment: e.target.value }))}
            />
          </div>

          <div>
            <label className="label">决策原因</label>
            <textarea
              rows={2}
              className="input resize-y"
              placeholder="为什么决定开发、采购、测试或暂缓"
              value={form.decision_reason}
              onChange={(e) => setForm((p) => ({ ...p, decision_reason: e.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
