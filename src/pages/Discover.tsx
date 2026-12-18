import { useMemo, useState, type FormEvent } from 'react';
import Modal from '../components/Modal';
import Screenshot from '../components/Screenshot';
import { uploadScreenshot } from '../lib/supabase';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { suggestCandidateCategories } from '../lib/aiAssist';
import { maskCustomerAccount } from '../lib/rbac';
import {
  DISCOVERY_SOURCE_LABEL,
  DISCOVERY_STATUS_LABEL,
  DISCOVERY_STATUS_STYLE,
  INTERACTION_FORMS,
  KNOWN_RISK_PROVIDERS,
  type DiscoveryInput,
  type DiscoverySource,
  type DiscoveryStatus,
} from '../lib/v3Types';

const EMPTY_FORM: DiscoveryInput = {
  proposed_name: '',
  source: 'support_feedback',
  target_website: '',
  risk_provider: '',
  interaction_form: '',
  description: '',
  screenshot_path: null,
  submitter: '',
  customer_account: '',
  reference_url: '',
};

type StatusTab = 'all' | 'pending' | 'active' | 'cataloged' | 'closed';

export default function Discover() {
  const { categories } = useData();
  const {
    discoveries,
    taxonomy,
    permissions,
    findSimilarCategories,
    addDiscovery,
    updateDiscovery,
    batchUpdateDiscoveries,
    catalogDiscovery,
  } = useV3();

  const [tab, setTab] = useState<StatusTab>('all');
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'' | DiscoverySource>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<DiscoveryInput>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const categoryName = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const similarHits = useMemo(
    () => findSimilarCategories(form.proposed_name),
    [form.proposed_name, findSimilarCategories],
  );

  const aiHints = useMemo(
    () =>
      suggestCandidateCategories(
        `${form.proposed_name} ${form.target_website} ${form.description}`,
        categories,
        taxonomy,
      ),
    [form.proposed_name, form.target_website, form.description, categories, taxonomy],
  );

  const counts = useMemo(() => {
    const c = { all: discoveries.length, pending: 0, active: 0, cataloged: 0, closed: 0 };
    for (const d of discoveries) {
      if (d.status === 'pending') c.pending += 1;
      else if (d.status === 'confirmed' || d.status === 'classified') c.active += 1;
      else if (d.status === 'cataloged') c.cataloged += 1;
      else c.closed += 1;
    }
    return c;
  }, [discoveries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return discoveries.filter((d) => {
      if (tab === 'pending' && d.status !== 'pending') return false;
      if (tab === 'active' && d.status !== 'confirmed' && d.status !== 'classified') return false;
      if (tab === 'cataloged' && d.status !== 'cataloged') return false;
      if (
        tab === 'closed' &&
        !['duplicate', 'unidentified', 'unconfirmed', 'not_captcha', 'archived'].includes(d.status)
      ) {
        return false;
      }
      if (sourceFilter && d.source !== sourceFilter) return false;
      if (q) {
        const hay = [
          d.proposed_name,
          d.target_website,
          d.risk_provider,
          d.interaction_form,
          d.description,
          d.customer_account,
          d.submitter,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [discoveries, tab, sourceFilter, query]);

  function flash(msg: string) {
    setBanner(msg);
    window.setTimeout(() => setBanner(null), 4000);
  }

  async function onPickFile(file?: File) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('图片不能超过 8MB');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const path = await uploadScreenshot(file);
      setForm((prev) => ({ ...prev, screenshot_path: path }));
    } catch (e) {
      setError(`上传失败：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setUploading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.proposed_name.trim()) return setError('请填写类型名称或暂定名称');
    if (!form.description.trim()) return setError('请填写特征描述或复现现象');
    addDiscovery({
      ...form,
      proposed_name: form.proposed_name.trim(),
      target_website: form.target_website.trim(),
      risk_provider: form.risk_provider.trim(),
      interaction_form: form.interaction_form.trim(),
      description: form.description.trim(),
      submitter: form.submitter.trim() || '内部成员',
      customer_account: form.customer_account.trim(),
      reference_url: form.reference_url.trim(),
    });
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(false);
    flash('已提交至新类型待审核队列');
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((d) => d.id)));
    }
  }

  function runBatch(status: DiscoveryStatus) {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    batchUpdateDiscoveries(ids, status, '运营审核');
    setSelectedIds(new Set());
    flash(`已批量更新 ${ids.length} 条记录为「${DISCOVERY_STATUS_LABEL[status]}」`);
  }

  async function onCatalog(id: string) {
    setBusyId(id);
    const res = await catalogDiscovery(id, '运营/产品');
    setBusyId(null);
    if (res.error) flash(`入库失败：${res.error}`);
    else flash('已转入正式验证类型库，全站可直接使用');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">新验证类型发现中心</h1>
          <p className="mt-1 text-sm text-slate-500">
            收集市场新出现或尚未收录的验证码类型：待审核 → 已确认 → 已归类 → 转入正式类型库（支持相似别名自动查重）
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setForm(EMPTY_FORM);
            setError(null);
            setModalOpen(true);
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M8 3v10M3 8h10" strokeLinecap="round" />
          </svg>
          提交新发现类型
        </button>
      </div>

      {banner && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-600/20">
          {banner}
        </div>
      )}

      {/* 状态流转 KPI */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <div className="text-xs text-slate-500">待审核队列</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-amber-600">
            {counts.pending}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">已确认 / 待入库</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-blue-600">
            {counts.active}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">已转入正式类型库</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">
            {counts.cataloged}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">重复 / 非验证 / 归档</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-600">
            {counts.closed}
          </div>
        </div>
      </div>

      {/* 筛选 + 批量操作条 */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {[
              { id: 'all' as StatusTab, label: `全部 (${counts.all})` },
              { id: 'pending' as StatusTab, label: `待审核 (${counts.pending})` },
              { id: 'active' as StatusTab, label: `已确认/归类 (${counts.active})` },
              { id: 'cataloged' as StatusTab, label: `已入库 (${counts.cataloged})` },
              { id: 'closed' as StatusTab, label: `其他 (${counts.closed})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            className="input w-52 py-1.5 text-xs"
            placeholder="搜索名称、网站、厂商或描述…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <select
            className="input w-auto py-1.5 text-xs"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as '' | DiscoverySource)}
          >
            <option value="">全部来源</option>
            {(Object.keys(DISCOVERY_SOURCE_LABEL) as DiscoverySource[]).map((s) => (
              <option key={s} value={s}>
                {DISCOVERY_SOURCE_LABEL[s]}
              </option>
            ))}
          </select>
        </div>

        {selectedIds.size > 0 && permissions.canAuditDiscoveries && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500">已选 {selectedIds.size} 条：</span>
            <button
              type="button"
              onClick={() => runBatch('confirmed')}
              className="rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-700 hover:bg-blue-100"
            >
              批量确认
            </button>
            <button
              type="button"
              onClick={() => runBatch('duplicate')}
              className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200"
            >
              标为重复
            </button>
            <button
              type="button"
              onClick={() => runBatch('archived')}
              className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-500 hover:bg-slate-200"
            >
              批量归档
            </button>
          </div>
        )}
      </div>

      {/* 发现列表 */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.size === filtered.length}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-slate-300"
                  />
                </th>
                <th className="px-3 py-3 font-medium">暂定名称 & 查重提示</th>
                <th className="px-3 py-3 font-medium">发现来源 / 提交人</th>
                <th className="px-3 py-3 font-medium">目标网站 / 厂商 / 交互</th>
                <th className="px-3 py-3 font-medium">特征描述</th>
                <th className="px-3 py-3 font-medium">截图</th>
                <th className="px-3 py-3 font-medium">审核状态</th>
                <th className="px-4 py-3 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-slate-400">
                    {discoveries.length === 0
                      ? '暂无新发现类型记录。一线客服、商务或技术发现未收录的新验证码时，点击右上角「提交新发现类型」进入审核队列。'
                      : '当前筛选条件下没有记录'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const rowSimilar =
                    item.status !== 'cataloged' ? findSimilarCategories(item.proposed_name) : [];
                  return (
                    <tr key={item.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          className="h-3.5 w-3.5 rounded border-slate-300"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-sm font-semibold text-slate-900">
                          {item.proposed_name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {item.created_at.slice(0, 10)}
                          {item.customer_account &&
                            ` · 客户 ${
                              permissions.canViewCustomerPrivacy
                                ? item.customer_account
                                : maskCustomerAccount(item.customer_account)
                            }`}
                        </div>
                        {item.linked_category_id && (
                          <div className="mt-1 inline-flex rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                            已入库：{categoryName.get(item.linked_category_id) ?? '正式类型'}
                          </div>
                        )}
                        {rowSimilar.length > 0 && (
                          <div className="mt-1 text-[11px] text-amber-700">
                            相似库内类型：{rowSimilar[0].category.name}（{rowSimilar[0].reason}）
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                          {DISCOVERY_SOURCE_LABEL[item.source]}
                        </span>
                        <div className="mt-1 text-[11px] text-slate-400">{item.submitter || '—'}</div>
                      </td>
                      <td className="px-3 py-3">
                        {item.target_website && (
                          <div className="font-medium text-slate-800">{item.target_website}</div>
                        )}
                        <div className="mt-0.5 flex flex-wrap gap-1 text-[11px] text-slate-500">
                          {item.risk_provider && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">
                              {item.risk_provider}
                            </span>
                          )}
                          {item.interaction_form && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                              {item.interaction_form}
                            </span>
                          )}
                          {!item.target_website && !item.risk_provider && !item.interaction_form && '—'}
                        </div>
                        {item.reference_url && (
                          <a
                            href={
                              item.reference_url.startsWith('http')
                                ? item.reference_url
                                : `https://${item.reference_url}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block text-[11px] text-brand-600 hover:underline"
                          >
                            参考链接 ↗
                          </a>
                        )}
                      </td>
                      <td className="max-w-[240px] px-3 py-3 text-slate-600">
                        <div className="line-clamp-3" title={item.description}>
                          {item.description}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {item.screenshot_path ? (
                          <Screenshot path={item.screenshot_path} className="h-10 w-14" />
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {permissions.canAuditDiscoveries ? (
                          <select
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset outline-none ${DISCOVERY_STATUS_STYLE[item.status]}`}
                            value={item.status}
                            onChange={(e) =>
                              updateDiscovery(item.id, { status: e.target.value as DiscoveryStatus })
                            }
                          >
                            {(Object.keys(DISCOVERY_STATUS_LABEL) as DiscoveryStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {DISCOVERY_STATUS_LABEL[s]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${DISCOVERY_STATUS_STYLE[item.status]}`}
                          >
                            {DISCOVERY_STATUS_LABEL[item.status]}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.status !== 'cataloged' && permissions.canAuditDiscoveries ? (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void onCatalog(item.id)}
                            className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {busyId === item.id ? '入库中…' : '转入正式类型库'}
                          </button>
                        ) : item.status !== 'cataloged' ? (
                          <span className="text-[11px] text-slate-400">待运营审核</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 提交新发现弹窗 */}
      <Modal
        open={modalOpen}
        title="提交新发现验证类型"
        subtitle="约 1 分钟完成登记；输入名称时自动比对正式库与别名，避免重复建类"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button
              type="submit"
              form="discover-form"
              className="btn-primary"
              disabled={uploading}
            >
              提交至待审核队列
            </button>
          </>
        }
      >
        <form id="discover-form" onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="d-name">
                类型名称或暂定名称 <span className="text-rose-500">*</span>
              </label>
              <input
                id="d-name"
                className="input"
                maxLength={80}
                required
                placeholder="例如：Imperva x-d-token / Cloudflare 隐形挑战"
                value={form.proposed_name}
                onChange={(e) => setForm((p) => ({ ...p, proposed_name: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="d-source">
                发现来源 <span className="text-rose-500">*</span>
              </label>
              <select
                id="d-source"
                className="input"
                value={form.source}
                onChange={(e) =>
                  setForm((p) => ({ ...p, source: e.target.value as DiscoverySource }))
                }
              >
                {(Object.keys(DISCOVERY_SOURCE_LABEL) as DiscoverySource[]).map((s) => (
                  <option key={s} value={s}>
                    {DISCOVERY_SOURCE_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {similarHits.length > 0 && (
            <div className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 ring-1 ring-amber-600/20">
              <div className="font-semibold">检测到相似已有验证类型（请确认是否重复）：</div>
              <ul className="mt-1 space-y-0.5">
                {similarHits.map((h) => (
                  <li key={h.category.id}>
                    • <strong>{h.category.name}</strong>（{h.reason}）
                  </li>
                ))}
              </ul>
            </div>
          )}

          {aiHints.length > 0 && (
            <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 ring-1 ring-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  特征识别候选（{aiHints[0].statusLabel}）
                </span>
                <span className="text-[11px] text-slate-400">
                  仅供辅助判断，请由人工核验确认
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                {aiHints.map((h) => (
                  <div
                    key={h.category.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded bg-white px-2.5 py-1.5 ring-1 ring-slate-200/80"
                  >
                    <div>
                      <span className="font-medium text-slate-900">{h.category.name}</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">
                        {h.matchedSignals.join(' · ')}
                      </span>
                    </div>
                    {h.detectedProvider && form.risk_provider !== h.detectedProvider && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, risk_provider: h.detectedProvider ?? p.risk_provider }))
                        }
                        className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-slate-800"
                      >
                        填入厂商：{h.detectedProvider}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="d-site">
                目标网站
              </label>
              <input
                id="d-site"
                className="input"
                placeholder="例如 vietnamairlines.com"
                value={form.target_website}
                onChange={(e) => setForm((p) => ({ ...p, target_website: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="d-provider">
                风控厂商（未知可空）
              </label>
              <input
                id="d-provider"
                className="input"
                list="risk-provider-list"
                placeholder="例如 Imperva / DataDome"
                value={form.risk_provider}
                onChange={(e) => setForm((p) => ({ ...p, risk_provider: e.target.value }))}
              />
              <datalist id="risk-provider-list">
                {KNOWN_RISK_PROVIDERS.map((rp) => (
                  <option key={rp} value={rp} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="d-form">
                验证交互形式（未知可空）
              </label>
              <select
                id="d-form"
                className="input"
                value={form.interaction_form}
                onChange={(e) => setForm((p) => ({ ...p, interaction_form: e.target.value }))}
              >
                <option value="">未知 / 暂不指定</option>
                {INTERACTION_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="d-submitter">
                提交人
              </label>
              <input
                id="d-submitter"
                className="input"
                placeholder="姓名 / 花名"
                value={form.submitter}
                onChange={(e) => setForm((p) => ({ ...p, submitter: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="d-customer">
                关联客户
              </label>
              <input
                id="d-customer"
                className="input"
                placeholder="客户账号 / UID（可选）"
                value={form.customer_account}
                onChange={(e) => setForm((p) => ({ ...p, customer_account: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="d-ref">
                参考链接
              </label>
              <input
                id="d-ref"
                className="input"
                placeholder="工单或文档 URL（可选）"
                value={form.reference_url}
                onChange={(e) => setForm((p) => ({ ...p, reference_url: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="d-desc">
              特征描述与现象 <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="d-desc"
              rows={3}
              required
              className="input resize-y"
              placeholder="描述触发条件、页面特征、请求头/Cookie 字段或客户反馈细节"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div>
            <label className="label">截图或资料（可选）</label>
            <div className="flex items-start gap-3">
              {form.screenshot_path ? (
                <div className="relative">
                  <Screenshot path={form.screenshot_path} className="h-20 w-28" />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, screenshot_path: null }))}
                    className="absolute -right-2 -top-2 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white"
                  >
                    移除
                  </button>
                </div>
              ) : (
                <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand-500 hover:text-brand-600">
                  <span className="text-xl leading-none">+</span>
                  {uploading ? '上传中…' : '上传截图'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => void onPickFile(e.target.files?.[0])}
                  />
                </label>
              )}
              <p className="mt-1 text-xs text-slate-400">支持 PNG / JPG，最大 8MB</p>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
              {error}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
