import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AccountFilter from '../components/AccountFilter';
import Modal from '../components/Modal';
import RecordForm from '../components/RecordForm';
import Screenshot from '../components/Screenshot';
import { supabase } from '../lib/supabase';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { maskCustomerAccount } from '../lib/rbac';
import { buildCategoryInsights, formatPrice } from '../lib/intelligence';
import { RESULT_LABEL, RESULT_STYLE, type RecordRow, type ResultType } from '../lib/types';

const PAGE_SIZE = 15;

export default function Records() {
  const {
    records,
    categories,
    vendors,
    capabilities,
    supplyReady,
    displayCurrency,
    usdToCny,
    loading,
  } = useData();
  const { permissions, mergedArchives, mergeDuplicateRecords } = useV3();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get('category') ?? '';

  const [account, setAccount] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [categoryId, setCategoryId] = useState(urlCategory);
  const [result, setResult] = useState<'' | ResultType>('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<RecordRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<RecordRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [mergeOpen, setMergeOpen] = useState(false);
  const [primaryId, setPrimaryId] = useState('');
  const [mergeReason, setMergeReason] = useState('');
  const [mergeBusy, setMergeBusy] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  useEffect(() => {
    if (urlCategory && urlCategory !== categoryId) {
      setCategoryId(urlCategory);
      setPage(1);
    }
  }, [urlCategory]);

  const supplyByCat = useMemo(() => {
    const map = new Map<string, { count: number; lowestPrice: number | null }>();
    if (!supplyReady) return map;
    const activeVendors = vendors.filter((v) => !v.is_archived);
    const insights = buildCategoryInsights(
      categories,
      records,
      activeVendors,
      capabilities,
      displayCurrency,
      usdToCny,
    );
    for (const i of insights) {
      map.set(i.category.id, {
        count: i.usableCapabilities.length,
        lowestPrice: i.lowestPrice,
      });
    }
    return map;
  }, [supplyReady, categories, records, vendors, capabilities, displayCurrency, usdToCny]);

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const categoryDeleted = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const c of categories) map.set(c.id, c.is_deleted);
    return map;
  }, [categories]);

  // 下拉选项来自现有记录，按拼音排序，空账号单独归为「无账号」
  const accounts = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      const a = r.customer_account.trim();
      if (a) set.add(a);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  }, [records]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (account === '__none__') {
        if (r.customer_account.trim()) return false;
      } else if (account && !r.customer_account.toLowerCase().includes(account.toLowerCase())) {
        return false;
      }
      if (from && r.record_date < from) return false;
      if (to && r.record_date > to) return false;
      if (categoryId && r.category_id !== categoryId) return false;
      if (result && r.result !== result) return false;
      return true;
    });
  }, [records, account, from, to, categoryId, result]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const filtersActive = Boolean(account || from || to || categoryId || result);

  function resetFilters() {
    setAccount('');
    setFrom('');
    setTo('');
    setCategoryId('');
    setResult('');
    setPage(1);
    if (urlCategory) setSearchParams({});
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(row: RecordRow) {
    setEditing(row);
    setFormOpen(true);
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    const { error } = await supabase.from('records').delete().eq('id', deleting.id);
    setDeleteBusy(false);
    if (error) {
      setNotice(`删除失败：${error.message}`);
      return;
    }
    setDeleting(null);
  }

  const selectedRecords = useMemo(
    () => records.filter((r) => selectedIds.has(r.id)),
    [records, selectedIds],
  );

  function toggleRowSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openMergeModal() {
    if (selectedRecords.length < 2) return;
    setPrimaryId(selectedRecords[0].id);
    setMergeReason('');
    setMergeOpen(true);
  }

  async function confirmMerge() {
    const primary = selectedRecords.find((r) => r.id === primaryId) ?? selectedRecords[0];
    const dups = selectedRecords.filter((r) => r.id !== primary.id);
    if (!primary || dups.length === 0) return;
    setMergeBusy(true);
    const res = await mergeDuplicateRecords(primary, dups, mergeReason.trim());
    setMergeBusy(false);
    if (res.error) {
      setNotice(res.error);
      return;
    }
    setMergeOpen(false);
    setSelectedIds(new Set());
  }

  function exportRecordsCsv(desensitized = true) {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = desensitized
      ? ['日期', '需求类型', '目标网站', '使用场景', '需求描述', '处理结果', '备注']
      : ['日期', '客户账号', '联系方式', '需求类型', '目标网站', '使用场景', '需求描述', '处理结果', '备注'];
    const dataRows = filtered.map((r) => {
      const cat = categoryName.get(r.category_id) ?? '未知分类';
      const base = [r.website || '', r.scenario || '', r.description || '', RESULT_LABEL[r.result], r.remark || ''];
      return desensitized
        ? [r.record_date, cat, ...base]
        : [r.record_date, r.customer_account || '无账号', r.contact || '', cat, ...base];
    });
    const csv = '\uFEFF' + [headers, ...dataRows].map((row) => row.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `客户需求记录_${desensitized ? '脱敏版' : '内部版'}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">需求记录</h1>
          <p className="mt-1 text-sm text-slate-500">
            共 {filtered.length} 条记录{filtersActive ? '（已筛选）' : ''}
            {!permissions.canViewCustomerPrivacy && ' · 当前角色已启用客户账号脱敏'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {permissions.canMergeRecords && selectedRecords.length >= 2 && (
            <button
              type="button"
              className="btn-ghost border-amber-300 bg-amber-50 text-xs text-amber-800 hover:bg-amber-100"
              onClick={openMergeModal}
            >
              合并已选重复需求 ({selectedRecords.length})
            </button>
          )}
          {mergedArchives.length > 0 && (
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => setArchiveOpen(true)}
            >
              合并历史 ({mergedArchives.length})
            </button>
          )}
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => exportRecordsCsv(true)}
            title="对外共享默认脱敏：不包含客户账号与联系方式"
          >
            脱敏导出 CSV
          </button>
          <button type="button" className="btn-primary" onClick={openNew}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 3v10M3 8h10" strokeLinecap="round" />
            </svg>
            新增需求
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
          <span>{notice}</span>
          <button type="button" className="text-xs underline" onClick={() => setNotice(null)}>
            关闭
          </button>
        </div>
      )}

      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label" htmlFor="f-account">
              客户账号
            </label>
            <AccountFilter
              id="f-account"
              value={account}
              placeholder={`全部账号（${accounts.length}）`}
              options={[
                { value: '', label: '全部账号' },
                { value: '__none__', label: '无账号' },
                ...accounts.map((a) => ({ value: a, label: a })),
              ]}
              onChange={(v) => {
                setAccount(v);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="f-category">
              需求类型
            </label>
            <select
              id="f-category"
              className="input"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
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
            <label className="label" htmlFor="f-from">
              开始日期
            </label>
            <input
              id="f-from"
              type="date"
              className="input"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="f-to">
              结束日期
            </label>
            <input
              id="f-to"
              type="date"
              className="input"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="f-result">
              处理结果
            </label>
            <div className="flex gap-2">
              <select
                id="f-result"
                className="input"
                value={result}
                onChange={(e) => {
                  setResult(e.target.value as '' | ResultType);
                  setPage(1);
                }}
              >
                <option value="">全部结果</option>
                {(Object.keys(RESULT_LABEL) as ResultType[]).map((r) => (
                  <option key={r} value={r}>
                    {RESULT_LABEL[r]}
                  </option>
                ))}
              </select>
              {filtersActive && (
                <button type="button" className="btn-ghost shrink-0 px-2" onClick={resetFilters} title="清除筛选">
                  清除
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {permissions.canMergeRecords && <th className="w-10 px-3 py-3 text-center font-medium">选</th>}
                <th className="whitespace-nowrap px-4 py-3 font-medium">日期</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">客户账号</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">需求类型</th>
                <th className="px-4 py-3 font-medium">需求描述</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">截图</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">处理结果</th>
                <th className="px-4 py-3 font-medium">备注</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={permissions.canMergeRecords ? 9 : 8} className="px-4 py-16 text-center text-slate-400">
                    加载中…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={permissions.canMergeRecords ? 9 : 8} className="px-4 py-16 text-center text-slate-400">
                    {filtersActive ? '没有符合条件的记录' : '暂无记录，点击右上角「新增需求」开始录入'}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-slate-50/60">
                  {permissions.canMergeRecords && (
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleRowSelect(r.id)}
                        className="h-3.5 w-3.5 rounded border-slate-300"
                      />
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{r.record_date}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                    {r.customer_account ? (
                      permissions.canViewCustomerPrivacy ? (
                        r.customer_account
                      ) : (
                        <span className="font-normal text-slate-500">
                          {maskCustomerAccount(r.customer_account)}
                        </span>
                      )
                    ) : (
                      <span className="font-normal text-slate-400">无账号</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {categoryName.get(r.category_id) ?? '未知分类'}
                        {categoryDeleted.get(r.category_id) ? '（已停用）' : ''}
                      </span>
                      {supplyReady && (() => {
                        const sup = supplyByCat.get(r.category_id);
                        const cnt = sup?.count ?? 0;
                        return (
                          <Link
                            to={`/sourcing?category=${r.category_id}`}
                            className={`text-[11px] hover:underline ${
                              cnt > 0
                                ? 'text-brand-600'
                                : r.result !== 'supported'
                                  ? 'font-medium text-rose-600'
                                  : 'text-slate-400'
                            }`}
                          >
                            {cnt > 0
                              ? `${cnt}家上游${
                                  sup?.lowestPrice !== null && sup?.lowestPrice !== undefined
                                    ? ` · ${formatPrice(sup.lowestPrice, displayCurrency)}起`
                                    : ''
                                }`
                              : '暂无上游 · 去寻源'}
                          </Link>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="max-w-[280px] px-4 py-3 text-slate-600">
                    {(r.website || r.scenario) && (
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        {r.website && (
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700">
                            {r.website}
                          </span>
                        )}
                        {r.scenario && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            {r.scenario}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="line-clamp-2" title={r.description}>
                      {r.description || '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {r.screenshot_path ? (
                      <Screenshot path={r.screenshot_path} className="h-10 w-14" />
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${RESULT_STYLE[r.result]}`}
                    >
                      {RESULT_LABEL[r.result]}
                    </span>
                  </td>
                  <td className="max-w-[180px] px-4 py-3 text-slate-500">
                    <div className="line-clamp-2" title={r.remark}>
                      {r.remark || '—'}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(r)}
                      className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
            <span>
              第 {currentPage} / {pageCount} 页
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-ghost px-2.5 py-1"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                上一页
              </button>
              <button
                type="button"
                className="btn-ghost px-2.5 py-1"
                disabled={currentPage >= pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                下一页
              </button>
            </div>
          </div>
        )}
      </div>

      <RecordForm
        key={editing?.id ?? 'new'}
        open={formOpen}
        record={editing}
        onClose={() => setFormOpen(false)}
      />

      <Modal
        open={mergeOpen}
        title={`合并重复需求（共选 ${selectedRecords.length} 条）`}
        subtitle="选择 1 条作为主记录保留；其余重复记录的完整内容将自动汇总进主记录备注并归档至合并历史，原始数据不丢失"
        onClose={() => setMergeOpen(false)}
        widthClass="max-w-xl"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setMergeOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void confirmMerge()}
              disabled={mergeBusy}
            >
              {mergeBusy ? '合并中…' : '确认合并'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600">选择要保留的主记录：</div>
            {selectedRecords.map((r) => (
              <label
                key={r.id}
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
                  primaryId === r.id ? 'border-slate-900 bg-slate-50' : 'border-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="primary-record"
                  checked={primaryId === r.id}
                  onChange={() => setPrimaryId(r.id)}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">
                    [{r.record_date}] {r.customer_account || '无账号'} ·{' '}
                    {categoryName.get(r.category_id) ?? '未知类型'}
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    {r.website ? `${r.website} · ` : ''}
                    {r.description || '无描述'}
                  </div>
                </div>
              </label>
            ))}
          </div>
          <div>
            <label className="label">合并说明（可选）</label>
            <input
              className="input"
              placeholder="例如：同一客户两次重复反馈"
              value={mergeReason}
              onChange={(e) => setMergeReason(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={archiveOpen}
        title={`已合并原始记录归档（${mergedArchives.length} 次合并）`}
        subtitle="每次合并的原始记录完整快照均保留在此，便于随时审计回溯"
        onClose={() => setArchiveOpen(false)}
        widthClass="max-w-3xl"
      >
        <div className="max-h-[55vh] space-y-3 overflow-auto">
          {mergedArchives.map((arch) => (
            <div key={arch.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
              <div className="flex items-center justify-between text-slate-500">
                <span>
                  合并于 {arch.merged_at.slice(0, 16).replace('T', ' ')} · 操作人 {arch.merged_by}
                </span>
                <span>共归档 {arch.original_records.length} 条原记录</span>
              </div>
              {arch.reason && <div className="mt-1 text-slate-700">说明：{arch.reason}</div>}
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg bg-slate-50 px-3">
                {arch.original_records.map((orig) => (
                  <li key={orig.id} className="py-2 text-slate-600">
                    <span className="font-medium text-slate-800">
                      [{orig.record_date}] {orig.customer_account || '无账号'}
                    </span>
                    {orig.website && <span className="ml-1.5 text-brand-600">@{orig.website}</span>}
                    <div className="mt-0.5 text-slate-500">{orig.description || orig.remark || '—'}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        title="删除需求记录"
        onClose={() => setDeleting(null)}
        widthClass="max-w-md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDeleting(null)}>
              取消
            </button>
            <button type="button" className="btn-danger" onClick={() => void confirmDelete()} disabled={deleteBusy}>
              {deleteBusy ? '删除中…' : '确认删除'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          确认删除客户{' '}
          <span className="font-medium text-slate-900">{deleting?.customer_account || '（无账号）'}</span> 于{' '}
          {deleting?.record_date} 的记录？删除后统计数据会立即更新，且无法恢复。
        </p>
      </Modal>
    </div>
  );
}
