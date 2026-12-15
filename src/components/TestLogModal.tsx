import { useState, type FormEvent } from 'react';
import Modal from './Modal';
import { supabase, todayISO } from '../lib/supabase';
import { useData } from '../lib/store';
import {
  STABILITY_STATUS_LABEL,
  type StabilityStatus,
  type VendorTest,
} from '../lib/types';

interface FormState {
  vendor_id: string;
  category_id: string;
  test_date: string;
  sample_size: string;
  success_rate: string;
  avg_latency_sec: string;
  stability_status: StabilityStatus;
  tester: string;
  summary: string;
  syncCapability: boolean;
}

export default function TestLogModal({
  open,
  testRow,
  defaultVendorId = '',
  defaultCategoryId = '',
  onClose,
}: {
  open: boolean;
  testRow: VendorTest | null;
  defaultVendorId?: string;
  defaultCategoryId?: string;
  onClose: () => void;
}) {
  const { vendors, categories, capabilities, pushNotice, refresh } = useData();
  const [form, setForm] = useState<FormState>({
    vendor_id: '',
    category_id: '',
    test_date: todayISO(),
    sample_size: '100',
    success_rate: '',
    avg_latency_sec: '',
    stability_status: 'stable',
    tester: '',
    summary: '',
    syncCapability: true,
  });
  const [initKey, setInitKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeVendors = vendors.filter((v) => !v.is_archived || v.id === testRow?.vendor_id);
  const activeCategories = categories.filter(
    (c) => !c.is_deleted || c.id === testRow?.category_id,
  );

  const key = testRow?.id ?? `new:${defaultVendorId}:${defaultCategoryId}`;
  if (open && initKey !== key) {
    setInitKey(key);
    if (testRow) {
      setForm({
        vendor_id: testRow.vendor_id,
        category_id: testRow.category_id ?? '',
        test_date: testRow.test_date,
        sample_size: testRow.sample_size !== null ? String(testRow.sample_size) : '',
        success_rate: testRow.success_rate !== null ? String(testRow.success_rate) : '',
        avg_latency_sec: testRow.avg_latency_sec !== null ? String(testRow.avg_latency_sec) : '',
        stability_status: testRow.stability_status,
        tester: testRow.tester,
        summary: testRow.summary,
        syncCapability: false,
      });
    } else {
      setForm({
        vendor_id: defaultVendorId || activeVendors[0]?.id || '',
        category_id: defaultCategoryId || '',
        test_date: todayISO(),
        sample_size: '100',
        success_rate: '',
        avg_latency_sec: '',
        stability_status: 'stable',
        tester: '',
        summary: '',
        syncCapability: true,
      });
    }
    setError(null);
  }
  if (!open && initKey !== null) setInitKey(null);

  function set<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.vendor_id) return setError('请选择上游平台');

    const sample = form.sample_size.trim() === '' ? null : Number(form.sample_size);
    const sr = form.success_rate.trim() === '' ? null : Number(form.success_rate);
    const lat = form.avg_latency_sec.trim() === '' ? null : Number(form.avg_latency_sec);

    if (sample !== null && (!Number.isInteger(sample) || sample <= 0)) {
      return setError('样本量请填写正整数');
    }
    if (sr !== null && (!Number.isFinite(sr) || sr < 0 || sr > 100)) {
      return setError('成功率应在 0 ~ 100 之间');
    }
    if (lat !== null && (!Number.isFinite(lat) || lat < 0)) {
      return setError('平均耗时不能为负数');
    }

    setSaving(true);
    setError(null);

    const payload = {
      vendor_id: form.vendor_id,
      category_id: form.category_id || null,
      test_date: form.test_date,
      sample_size: sample,
      success_rate: sr,
      avg_latency_sec: lat,
      stability_status: form.stability_status,
      tester: form.tester.trim(),
      summary: form.summary.trim(),
    };

    const res = testRow
      ? await supabase.from('vendor_tests').update(payload).eq('id', testRow.id)
      : await supabase.from('vendor_tests').insert(payload);

    if (res.error) {
      setSaving(false);
      return setError(res.error.message);
    }

    // 可选：把本次实测成功率/耗时同步回写到平台能力矩阵，保持报价与实测一致
    if (form.syncCapability && form.category_id && (sr !== null || lat !== null)) {
      const existing = capabilities.find(
        (c) => c.vendor_id === form.vendor_id && c.category_id === form.category_id,
      );
      const vendor = vendors.find((v) => v.id === form.vendor_id);
      if (existing) {
        await supabase
          .from('vendor_capabilities')
          .update({
            ...(sr !== null ? { success_rate: sr } : {}),
            ...(lat !== null ? { avg_latency_sec: lat } : {}),
            last_verified_at: form.test_date,
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('vendor_capabilities').upsert(
          {
            vendor_id: form.vendor_id,
            category_id: form.category_id,
            support_level: form.stability_status === 'stable' ? 'supported' : 'beta',
            currency: vendor?.region === 'domestic' ? 'CNY' : 'USD',
            success_rate: sr,
            avg_latency_sec: lat,
            last_verified_at: form.test_date,
          },
          { onConflict: 'vendor_id,category_id' },
        );
      }
    }

    setSaving(false);
    const vendorName = vendors.find((v) => v.id === form.vendor_id)?.name ?? '上游平台';
    const catName =
      categories.find((c) => c.id === form.category_id)?.name ?? '综合稳定性测试';
    pushNotice({
      title: testRow ? '已更新实测记录' : '已录入实测记录',
      account: vendorName,
      categoryName: catName,
      description:
        sr !== null ? `成功率 ${sr}% · ${STABILITY_STATUS_LABEL[form.stability_status]}` : form.summary,
    });
    void refresh();
    onClose();
  }

  return (
    <Modal
      open={open}
      title={testRow ? '编辑实测记录' : '录入实测与稳定性日志'}
      subtitle="记录真实压测成功率、耗时和波动现象，辅助团队判断平台是否稳定可靠"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" form="test-log-form" className="btn-primary" disabled={saving}>
            {saving ? '保存中…' : '保存实测'}
          </button>
        </>
      }
    >
      <form id="test-log-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="t-vendor">
              上游平台 <span className="text-rose-500">*</span>
            </label>
            <select
              id="t-vendor"
              className="input"
              value={form.vendor_id}
              onChange={(e) => set('vendor_id', e.target.value)}
            >
              <option value="">请选择平台</option>
              {activeVendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="t-cat">
              测试验证码类型
            </label>
            <select
              id="t-cat"
              className="input"
              value={form.category_id}
              onChange={(e) => set('category_id', e.target.value)}
            >
              <option value="">综合 / 未指定类型</option>
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.is_deleted ? '（已停用）' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="t-date">
              测试日期
            </label>
            <input
              id="t-date"
              type="date"
              className="input"
              required
              value={form.test_date}
              onChange={(e) => set('test_date', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="t-status">
              稳定性结论
            </label>
            <select
              id="t-status"
              className="input"
              value={form.stability_status}
              onChange={(e) => set('stability_status', e.target.value as StabilityStatus)}
            >
              {(Object.keys(STABILITY_STATUS_LABEL) as StabilityStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STABILITY_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="t-sr">
              实测成功率 (%)
            </label>
            <input
              id="t-sr"
              type="number"
              step="0.1"
              min="0"
              max="100"
              className="input"
              placeholder="例如 96.5"
              value={form.success_rate}
              onChange={(e) => set('success_rate', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="t-lat">
              平均耗时 (秒)
            </label>
            <input
              id="t-lat"
              type="number"
              step="0.1"
              min="0"
              className="input"
              placeholder="例如 7.2"
              value={form.avg_latency_sec}
              onChange={(e) => set('avg_latency_sec', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="t-sample">
              测试样本量 (次)
            </label>
            <input
              id="t-sample"
              type="number"
              min="1"
              className="input"
              placeholder="例如 200"
              value={form.sample_size}
              onChange={(e) => set('sample_size', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="t-tester">
              测试人
            </label>
            <input
              id="t-tester"
              className="input"
              placeholder="姓名 / 花名（可选）"
              value={form.tester}
              onChange={(e) => set('tester', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="t-summary">
            现象与结论说明
          </label>
          <textarea
            id="t-summary"
            rows={3}
            className="input resize-y"
            placeholder="例如：晚高峰 20:00 并发 50 路下成功率保持 95%+，偶发超时 3%，无大面积报错"
            value={form.summary}
            onChange={(e) => set('summary', e.target.value)}
          />
        </div>

        {form.category_id && (
          <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.syncCapability}
              onChange={(e) => set('syncCapability', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            同步更新该平台对应验证码类型的「实测成功率」与「平均耗时」
          </label>
        )}

        {error && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
