import { useMemo, useState, type FormEvent } from 'react';
import Modal from './Modal';
import Screenshot from './Screenshot';
import { supabase, uploadScreenshot, todayISO } from '../lib/supabase';
import { markLocalWrite, unmarkLocalWrite } from '../lib/localWrites';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { findSimilarRecords, suggestCandidateCategories } from '../lib/aiAssist';
import {
  RESULT_LABEL,
  SCENARIOS,
  type RecordInput,
  type RecordRow,
  type ResultType,
} from '../lib/types';

const emptyForm = (categoryId = ''): RecordInput => ({
  record_date: todayISO(),
  customer_account: '',
  category_id: categoryId,
  description: '',
  screenshot_path: null,
  result: 'pending',
  remark: '',
  website: '',
  scenario: '',
  contact: '',
  submitter_id: '',
});

export default function RecordForm({
  open,
  record,
  onClose,
}: {
  open: boolean;
  record: RecordRow | null;
  onClose: () => void;
}) {
  const { categories, records, pushNotice, refresh } = useData();
  const { taxonomy } = useV3();
  const [form, setForm] = useState<RecordInput>(() => emptyForm());
  const [initFor, setInitFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [catNotice, setCatNotice] = useState<string | null>(null);

  // 打开弹窗时同步一次表单初始值
  const key = record?.id ?? 'new';
  if (open && initFor !== key) {
    setInitFor(key);
    if (record) {
      const { id: _id, created_by: _cb, created_by_email: _cbe, created_at: _ca, updated_at: _ua, ...rest } = record;
      setForm(rest);
    } else {
      setForm(emptyForm(categories.find((c) => !c.is_deleted)?.id ?? ''));
    }
    setError(null);
    setAddingCat(false);
    setNewCatName('');
    setCatNotice(null);
  }
  if (!open && initFor !== null) setInitFor(null);

  const options = categories.filter((c) => !c.is_deleted || c.id === record?.category_id);

  // 3.0 相似需求提醒 + 3.1 AI 辅助候选类型推荐（严格标记待人工确认）
  const similarRecords = useMemo(
    () =>
      findSimilarRecords(
        {
          customer_account: form.customer_account,
          website: form.website,
          category_id: form.category_id,
        },
        records,
        record?.id,
      ),
    [form.customer_account, form.website, form.category_id, records, record?.id],
  );

  const aiCandidates = useMemo(
    () =>
      suggestCandidateCategories(
        `${form.website} ${form.description} ${form.remark}`,
        categories,
        taxonomy,
      ).filter((c) => c.category.id !== form.category_id),
    [form.website, form.description, form.remark, categories, taxonomy, form.category_id],
  );

  function set<K extends keyof RecordInput>(field: K, value: RecordInput[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function createCategoryInline(): Promise<string | null> {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setError('请填写新建的需求类型名称');
      return null;
    }

    const lower = trimmed.toLowerCase();
    const existingActive = categories.find(
      (c) => !c.is_deleted && c.name.trim().toLowerCase() === lower,
    );
    if (existingActive) {
      set('category_id', existingActive.id);
      setAddingCat(false);
      setNewCatName('');
      setError(null);
      setCatNotice(`已存在同名类型，已自动选中「${existingActive.name}」`);
      return existingActive.id;
    }

    setCreatingCat(true);
    setError(null);
    const existingDeleted = categories.find(
      (c) => c.is_deleted && c.name.trim().toLowerCase() === lower,
    );
    let createdId: string | null = null;
    let errMsg: string | null = null;

    if (existingDeleted) {
      const res = await supabase
        .from('categories')
        .update({ is_deleted: false })
        .eq('id', existingDeleted.id)
        .select('id')
        .single();
      if (res.error) errMsg = res.error.message;
      else createdId = res.data.id as string;
    } else {
      const maxOrder = categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
      const res = await supabase
        .from('categories')
        .insert({ name: trimmed, sort_order: maxOrder + 1 })
        .select('id')
        .single();
      if (res.error) errMsg = res.error.message;
      else createdId = res.data.id as string;
    }
    setCreatingCat(false);

    if (errMsg || !createdId) {
      setError(`新建需求类型失败：${errMsg ?? '未知错误'}`);
      return null;
    }

    await refresh();
    set('category_id', createdId);
    setAddingCat(false);
    setNewCatName('');
    setCatNotice(`已新建并选中「${trimmed}」`);
    return createdId;
  }

  async function onPickFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('图片不能超过 8MB');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const path = await uploadScreenshot(file);
      set('screenshot_path', path);
    } catch (e) {
      setError(`截图上传失败：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    let finalCategoryId = form.category_id;
    let finalCategoryName =
      categories.find((c) => c.id === form.category_id)?.name ?? '未知分类';

    if (addingCat && newCatName.trim()) {
      const createdName = newCatName.trim();
      const createdId = await createCategoryInline();
      if (!createdId) return;
      finalCategoryId = createdId;
      finalCategoryName = createdName;
    }

    if (!finalCategoryId) return setError('请选择或新建需求类型');

    setSaving(true);
    setError(null);
    const payload = {
      ...form,
      category_id: finalCategoryId,
      customer_account: form.customer_account.trim(),
      description: form.description.trim(),
      remark: form.remark.trim(),
    };
    let err = null;
    let savedId = record?.id ?? '';
    if (record) {
      const res = await supabase.from('records').update(payload).eq('id', record.id);
      err = res.error;
    } else {
      // 先登记 id，实时推回来时就能认出「这条是我自己提交的」
      savedId = crypto.randomUUID();
      markLocalWrite(savedId);
      const res = await supabase.from('records').insert({ ...payload, id: savedId });
      err = res.error;
      if (err) unmarkLocalWrite(savedId);
    }
    setSaving(false);

    if (err) {
      setError(err.message);
      return;
    }

    // 保存成功立即提示，不依赖实时推送是否及时
    pushNotice({
      title: record ? '已更新需求' : '已新增需求',
      account: payload.customer_account || '无账号客户',
      categoryName: finalCategoryName,
      description: payload.description,
      recordId: savedId,
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      title={record ? '编辑需求记录' : '新增需求记录'}
      subtitle="保存后所有在线同事会实时看到更新"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" form="record-form" className="btn-primary" disabled={saving || uploading}>
            {saving ? '保存中…' : '保存'}
          </button>
        </>
      }
    >
      <form id="record-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="record_date">
              日期
            </label>
            <input
              id="record_date"
              type="date"
              className="input"
              required
              value={form.record_date}
              onChange={(e) => set('record_date', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="customer_account">
              客户账号
            </label>
            <input
              id="customer_account"
              className="input"
              placeholder="客户账号 / UID（无账号可留空）"
              value={form.customer_account}
              onChange={(e) => set('customer_account', e.target.value)}
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700" htmlFor="category_id">
                需求类型 <span className="text-rose-500">*</span>
              </label>
              {!addingCat ? (
                <button
                  type="button"
                  onClick={() => {
                    setAddingCat(true);
                    setCatNotice(null);
                    setError(null);
                  }}
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                >
                  + 新建类型
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAddingCat(false);
                    setNewCatName('');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  返回选择
                </button>
              )}
            </div>

            {addingCat ? (
              <div className="flex gap-1.5">
                <input
                  id="new_category_name"
                  className="input"
                  maxLength={30}
                  autoFocus
                  placeholder="输入新类型名称，如：反爬/WAF令牌"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void createCategoryInline();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setAddingCat(false);
                      setNewCatName('');
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-primary shrink-0 px-3 text-xs"
                  disabled={creatingCat || !newCatName.trim()}
                  onClick={() => void createCategoryInline()}
                >
                  {creatingCat ? '创建中…' : '创建'}
                </button>
              </div>
            ) : (
              <select
                id="category_id"
                className="input"
                value={form.category_id}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setAddingCat(true);
                    setCatNotice(null);
                    setError(null);
                    return;
                  }
                  setCatNotice(null);
                  set('category_id', e.target.value);
                }}
              >
                <option value="">请选择</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.is_deleted ? '（已停用）' : ''}
                  </option>
                ))}
                <option value="__new__">＋ 新建需求类型…</option>
              </select>
            )}

            {catNotice && (
              <p className="mt-1 text-xs text-emerald-600">{catNotice}</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="result">
              处理结果
            </label>
            <select
              id="result"
              className="input"
              value={form.result}
              onChange={(e) => set('result', e.target.value as ResultType)}
            >
              {(Object.keys(RESULT_LABEL) as ResultType[]).map((r) => (
                <option key={r} value={r}>
                  {RESULT_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="website">
              目标网站
            </label>
            <input
              id="website"
              className="input"
              placeholder="例如 ticketmaster.com"
              value={form.website}
              onChange={(e) => set('website', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="scenario">
              使用场景
            </label>
            <select
              id="scenario"
              className="input"
              value={form.scenario}
              onChange={(e) => set('scenario', e.target.value)}
            >
              <option value="">未指定</option>
              {SCENARIOS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="contact">
              联系方式
            </label>
            <input
              id="contact"
              className="input"
              placeholder="邮箱 / 微信（可选）"
              value={form.contact}
              onChange={(e) => set('contact', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="description">
            需求描述
          </label>
          <textarea
            id="description"
            rows={3}
            className="input resize-y"
            placeholder="客户的具体需求内容（粘贴报错头、字段或现象可自动提示候选类型）"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>

        {/* 3.1 AI 辅助候选类型推荐（严格标记待人工确认） */}
        {aiCandidates.length > 0 && (
          <div className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-semibold text-blue-900">
                候选验证类型推荐
                <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                  AI 辅助建议 · 待人工确认
                </span>
              </span>
              <span className="text-[11px] text-slate-400">基于关键词/特征匹配，请人工核对</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {aiCandidates.map((hint) => (
                <button
                  key={hint.category.id}
                  type="button"
                  onClick={() => {
                    setAddingCat(false);
                    set('category_id', hint.category.id);
                    setCatNotice(`已采纳建议类型「${hint.category.name}」（请人工核对）`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs text-slate-700 ring-1 ring-blue-200 transition hover:bg-blue-50 hover:text-blue-800"
                >
                  <span className="font-medium">{hint.category.name}</span>
                  <span className="text-[10px] text-slate-400">
                    ({hint.matchedSignals[0]})
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3.0 相似/重复需求提醒 */}
        {similarRecords.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-900">
            <div className="font-semibold">
              检测到 {similarRecords.length} 条相似历史需求（提交前请确认是否重复）：
            </div>
            <ul className="mt-1 space-y-0.5 text-[11px] text-amber-800">
              {similarRecords.slice(0, 3).map(({ record: r, reason }) => (
                <li key={r.id} className="truncate">
                  • [{r.record_date}] {r.customer_account || '无账号'}
                  {r.website ? ` @${r.website}` : ''} — {reason}
                  {r.description ? `：${r.description.slice(0, 40)}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label className="label">验证截图</label>
          <div className="flex items-start gap-3">
            {form.screenshot_path ? (
              <div className="relative">
                <Screenshot path={form.screenshot_path} className="h-20 w-28" />
                <button
                  type="button"
                  onClick={() => set('screenshot_path', null)}
                  className="absolute -right-2 -top-2 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white"
                >
                  移除
                </button>
              </div>
            ) : (
              <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand-500 hover:text-brand-600">
                <span className="text-xl leading-none">+</span>
                {uploading ? '上传中…' : '选择图片'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => void onPickFile(e.target.files?.[0])}
                />
              </label>
            )}
            <p className="mt-1 text-xs text-slate-400">支持 PNG / JPG，单张不超过 8MB</p>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="remark">
            备注
          </label>
          <textarea
            id="remark"
            rows={2}
            className="input resize-y"
            placeholder="补充说明（可选）"
            value={form.remark}
            onChange={(e) => set('remark', e.target.value)}
          />
        </div>

        {error && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
