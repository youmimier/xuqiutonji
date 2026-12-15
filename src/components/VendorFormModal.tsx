import { useState, type FormEvent } from 'react';
import Modal from './Modal';
import { supabase } from '../lib/supabase';
import { useData } from '../lib/store';
import {
  REGION_LABEL,
  VENDOR_STATUS_LABEL,
  type Vendor,
  type VendorInput,
  type VendorRegion,
  type VendorStatus,
} from '../lib/types';

const EMPTY_VENDOR: VendorInput = {
  name: '',
  website: '',
  docs_url: '',
  region: 'overseas',
  payment_methods: '',
  status: 'researching',
  stability_score: 3,
  speed_score: 3,
  api_score: 3,
  support_score: 3,
  cost_score: 3,
  contact_info: '',
  pros: '',
  cons: '',
  summary: '',
};

const SCORE_FIELDS: { key: keyof Pick<VendorInput, 'stability_score' | 'speed_score' | 'api_score' | 'support_score' | 'cost_score'>; label: string; hint: string }[] = [
  { key: 'stability_score', label: '稳定性', hint: '成功率与抗波动' },
  { key: 'speed_score', label: '响应速度', hint: '识别出结果耗时' },
  { key: 'cost_score', label: '性价比', hint: '价格与计费灵活性' },
  { key: 'api_score', label: 'API 友好度', hint: '文档清晰与对接成本' },
  { key: 'support_score', label: '售后响应', hint: '工单/商务支持速度' },
];

export default function VendorFormModal({
  open,
  vendor,
  onClose,
  onSaved,
}: {
  open: boolean;
  vendor: Vendor | null;
  onClose: () => void;
  onSaved?: (savedVendor: Vendor) => void;
}) {
  const { pushNotice, refresh } = useData();
  const [form, setForm] = useState<VendorInput>(EMPTY_VENDOR);
  const [initKey, setInitKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const key = vendor?.id ?? 'new';
  if (open && initKey !== key) {
    setInitKey(key);
    if (vendor) {
      const { id: _id, is_archived: _arch, created_at: _ca, updated_at: _ua, ...rest } = vendor;
      setForm(rest);
    } else {
      setForm({ ...EMPTY_VENDOR });
    }
    setError(null);
  }
  if (!open && initKey !== null) setInitKey(null);

  function set<K extends keyof VendorInput>(field: K, value: VendorInput[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return setError('请填写平台名称');

    setSaving(true);
    setError(null);
    const payload: VendorInput = {
      ...form,
      name,
      website: form.website.trim(),
      docs_url: form.docs_url.trim(),
      payment_methods: form.payment_methods.trim(),
      contact_info: form.contact_info.trim(),
      pros: form.pros.trim(),
      cons: form.cons.trim(),
      summary: form.summary.trim(),
    };

    const res = vendor
      ? await supabase.from('vendors').update(payload).eq('id', vendor.id).select().single()
      : await supabase.from('vendors').insert(payload).select().single();

    setSaving(false);
    if (res.error) {
      setError(
        res.error.message.includes('duplicate') ? `平台「${name}」已存在` : res.error.message,
      );
      return;
    }

    pushNotice({
      title: vendor ? '已更新上游平台' : '已新增上游平台',
      account: name,
      categoryName: VENDOR_STATUS_LABEL[payload.status],
      description: payload.summary || payload.pros || '已同步至供应链情报库',
    });
    void refresh();
    if (res.data) onSaved?.(res.data as Vendor);
    onClose();
  }

  return (
    <Modal
      open={open}
      title={vendor ? `编辑平台 · ${vendor.name}` : '新增上游验证码平台'}
      subtitle="录入平台基础信息、五维评估分与引入结论，保存后全员实时同步"
      onClose={onClose}
      widthClass="max-w-3xl"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" form="vendor-form" className="btn-primary" disabled={saving}>
            {saving ? '保存中…' : '保存平台档案'}
          </button>
        </>
      }
    >
      <form id="vendor-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="v-name">
              平台名称 <span className="text-rose-500">*</span>
            </label>
            <input
              id="v-name"
              className="input"
              placeholder="例如：CapSolver / 2Captcha / YesCaptcha"
              maxLength={60}
              required
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="v-status">
              引入状态
            </label>
            <select
              id="v-status"
              className="input"
              value={form.status}
              onChange={(e) => set('status', e.target.value as VendorStatus)}
            >
              {(Object.keys(VENDOR_STATUS_LABEL) as VendorStatus[]).map((s) => (
                <option key={s} value={s}>
                  {VENDOR_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="v-region">
              节点区域
            </label>
            <select
              id="v-region"
              className="input"
              value={form.region}
              onChange={(e) => set('region', e.target.value as VendorRegion)}
            >
              {(Object.keys(REGION_LABEL) as VendorRegion[]).map((r) => (
                <option key={r} value={r}>
                  {REGION_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="v-website">
              官网地址
            </label>
            <input
              id="v-website"
              className="input"
              placeholder="https://..."
              value={form.website}
              onChange={(e) => set('website', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="v-docs">
              API 文档 / 报价页
            </label>
            <input
              id="v-docs"
              className="input"
              placeholder="https://docs..."
              value={form.docs_url}
              onChange={(e) => set('docs_url', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="v-payment">
              结算与充值方式
            </label>
            <input
              id="v-payment"
              className="input"
              placeholder="例如：USDT / 支付宝 / 信用卡 / 对公开票"
              value={form.payment_methods}
              onChange={(e) => set('payment_methods', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="v-contact">
              商务联系 / 工单渠道
            </label>
            <input
              id="v-contact"
              className="input"
              placeholder="Telegram / 微信 / 商务邮箱 / 工单群"
              value={form.contact_info}
              onChange={(e) => set('contact_info', e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-800">五维综合评分（1 ~ 5 分）</span>
            <span className="text-xs text-slate-500">
              当前均分：
              <strong className="ml-1 text-brand-700">
                {(
                  (form.stability_score +
                    form.speed_score +
                    form.cost_score +
                    form.api_score +
                    form.support_score) /
                  5
                ).toFixed(1)}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SCORE_FIELDS.map((item) => (
              <div key={item.key} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                <div className="text-xs font-medium text-slate-800">{item.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{item.hint}</div>
                <div className="mt-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => set(item.key, n)}
                      className={`flex h-6 w-6 items-center justify-center rounded text-xs font-semibold transition ${
                        form[item.key] >= n
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="v-pros">
              核心优势
            </label>
            <textarea
              id="v-pros"
              rows={2}
              className="input resize-y"
              placeholder="例如：reCAPTCHA / Turnstile 高并发稳定、支持按量阶梯折扣"
              value={form.pros}
              onChange={(e) => set('pros', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="v-cons">
              短板 / 风险点
            </label>
            <textarea
              id="v-cons"
              rows={2}
              className="input resize-y"
              placeholder="例如：高峰期延迟升高、不支持部分国内滑块、仅支持加密币充值"
              value={form.cons}
              onChange={(e) => set('cons', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="v-summary">
            选型结论 / 备注
          </label>
          <textarea
            id="v-summary"
            rows={2}
            className="input resize-y"
            placeholder="建议定位（主力 / 备切 / 特定品类专用）或后续跟进计划"
            value={form.summary}
            onChange={(e) => set('summary', e.target.value)}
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
