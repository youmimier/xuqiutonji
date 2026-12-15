import { useMemo, useState } from 'react';
import Modal from './Modal';
import { supabase, todayISO } from '../lib/supabase';
import { useData } from '../lib/store';
import {
  SUPPORT_LEVEL_LABEL,
  type CurrencyCode,
  type SupportLevel,
  type Vendor,
  type VendorCapability,
} from '../lib/types';

interface DraftRow {
  enabled: boolean;
  existingId: string | null;
  support_level: SupportLevel;
  price_per_1k: string;
  currency: CurrencyCode;
  success_rate: string;
  avg_latency_sec: string;
  pricing_note: string;
  note: string;
}

export default function CapabilityMatrixModal({
  open,
  vendor,
  onClose,
}: {
  open: boolean;
  vendor: Vendor | null;
  onClose: () => void;
}) {
  const { categories, records, capabilities, pushNotice, refresh } = useData();
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [initKey, setInitKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const demandStats = useMemo(() => {
    const map = new Map<string, { total: number; unmet: number }>();
    for (const r of records) {
      const cur = map.get(r.category_id) ?? { total: 0, unmet: 0 };
      cur.total += 1;
      if (r.result !== 'supported') cur.unmet += 1;
      map.set(r.category_id, cur);
    }
    return map;
  }, [records]);

  const vendorCapsByCat = useMemo(() => {
    const map = new Map<string, VendorCapability>();
    if (!vendor) return map;
    for (const c of capabilities) {
      if (c.vendor_id === vendor.id) map.set(c.category_id, c);
    }
    return map;
  }, [vendor, capabilities]);

  const targetCategories = useMemo(() => {
    const list = categories.filter((c) => !c.is_deleted || vendorCapsByCat.has(c.id));
    // 优先展示未满足需求多的验证码类型，便于精准填报
    return [...list].sort((a, b) => {
      const da = demandStats.get(a.id) ?? { total: 0, unmet: 0 };
      const db = demandStats.get(b.id) ?? { total: 0, unmet: 0 };
      return db.unmet - da.unmet || db.total - da.total || a.sort_order - b.sort_order;
    });
  }, [categories, vendorCapsByCat, demandStats]);

  const key = vendor ? `${vendor.id}:${vendorCapsByCat.size}` : null;
  if (open && vendor && initKey !== key) {
    setInitKey(key);
    const defaultCurrency: CurrencyCode = vendor.region === 'domestic' ? 'CNY' : 'USD';
    const next: Record<string, DraftRow> = {};
    for (const cat of targetCategories) {
      const hit = vendorCapsByCat.get(cat.id);
      next[cat.id] = hit
        ? {
            enabled: true,
            existingId: hit.id,
            support_level: hit.support_level,
            price_per_1k: hit.price_per_1k !== null ? String(hit.price_per_1k) : '',
            currency: hit.currency,
            success_rate: hit.success_rate !== null ? String(hit.success_rate) : '',
            avg_latency_sec: hit.avg_latency_sec !== null ? String(hit.avg_latency_sec) : '',
            pricing_note: hit.pricing_note,
            note: hit.note,
          }
        : {
            enabled: false,
            existingId: null,
            support_level: 'supported',
            price_per_1k: '',
            currency: defaultCurrency,
            success_rate: '',
            avg_latency_sec: '',
            pricing_note: '',
            note: '',
          };
    }
    setDrafts(next);
    setError(null);
  }
  if (!open && initKey !== null) setInitKey(null);

  function updateRow(catId: string, patch: Partial<DraftRow>) {
    setDrafts((prev) => ({
      ...prev,
      [catId]: { ...prev[catId], ...patch },
    }));
  }

  async function onSave() {
    if (!vendor) return;
    setSaving(true);
    setError(null);

    const toUpsert: Array<{
      vendor_id: string;
      category_id: string;
      support_level: SupportLevel;
      price_per_1k: number | null;
      currency: CurrencyCode;
      success_rate: number | null;
      avg_latency_sec: number | null;
      pricing_note: string;
      last_verified_at: string;
      note: string;
    }> = [];
    const toDeleteIds: string[] = [];

    for (const cat of targetCategories) {
      const row = drafts[cat.id];
      if (!row) continue;
      if (!row.enabled) {
        if (row.existingId) toDeleteIds.push(row.existingId);
        continue;
      }

      const price = row.price_per_1k.trim() === '' ? null : Number(row.price_per_1k);
      const sr = row.success_rate.trim() === '' ? null : Number(row.success_rate);
      const lat = row.avg_latency_sec.trim() === '' ? null : Number(row.avg_latency_sec);

      if (price !== null && (!Number.isFinite(price) || price < 0)) {
        setSaving(false);
        return setError(`「${cat.name}」的千次报价格式不正确`);
      }
      if (sr !== null && (!Number.isFinite(sr) || sr < 0 || sr > 100)) {
        setSaving(false);
        return setError(`「${cat.name}」的成功率应在 0 ~ 100 之间`);
      }
      if (lat !== null && (!Number.isFinite(lat) || lat < 0)) {
        setSaving(false);
        return setError(`「${cat.name}」的平均耗时不能为负数`);
      }

      toUpsert.push({
        vendor_id: vendor.id,
        category_id: cat.id,
        support_level: row.support_level,
        price_per_1k: price,
        currency: row.currency,
        success_rate: sr,
        avg_latency_sec: lat,
        pricing_note: row.pricing_note.trim(),
        last_verified_at: todayISO(),
        note: row.note.trim(),
      });
    }

    if (toUpsert.length > 0) {
      const res = await supabase
        .from('vendor_capabilities')
        .upsert(toUpsert, { onConflict: 'vendor_id,category_id' });
      if (res.error) {
        setSaving(false);
        return setError(res.error.message);
      }
    }

    if (toDeleteIds.length > 0) {
      const res = await supabase.from('vendor_capabilities').delete().in('id', toDeleteIds);
      if (res.error) {
        setSaving(false);
        return setError(res.error.message);
      }
    }

    setSaving(false);
    pushNotice({
      title: '能力与报价已更新',
      account: vendor.name,
      categoryName: `已配置 ${toUpsert.length} 类能力`,
      description: '供需匹配与比价矩阵已同步刷新',
    });
    void refresh();
    onClose();
  }

  return (
    <Modal
      open={open}
      title={vendor ? `配置能力与报价 · ${vendor.name}` : '配置能力与报价'}
      subtitle="按公司未满足需求优先排序，勾选该平台可提供的验证码能力并填写千次报价与实测表现"
      onClose={onClose}
      widthClass="max-w-5xl"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="button" className="btn-primary" onClick={() => void onSave()} disabled={saving}>
            {saving ? '保存中…' : '保存全部配置'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {targetCategories.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            请先在「验证码类型」页面创建至少一个类型
          </div>
        ) : (
          <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500">
                <tr>
                  <th className="w-10 px-3 py-2.5 text-center font-medium">启用</th>
                  <th className="px-3 py-2.5 font-medium">验证码类型（含需求热度）</th>
                  <th className="w-28 px-2 py-2.5 font-medium">支持程度</th>
                  <th className="w-36 px-2 py-2.5 font-medium">报价 / 千次</th>
                  <th className="w-24 px-2 py-2.5 font-medium">成功率 (%)</th>
                  <th className="w-24 px-2 py-2.5 font-medium">耗时 (秒)</th>
                  <th className="px-2 py-2.5 font-medium">计费/实测备注</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {targetCategories.map((cat) => {
                  const row = drafts[cat.id];
                  if (!row) return null;
                  const stat = demandStats.get(cat.id) ?? { total: 0, unmet: 0 };
                  return (
                    <tr
                      key={cat.id}
                      className={row.enabled ? 'bg-brand-50/20' : 'opacity-70 hover:opacity-100'}
                    >
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={row.enabled}
                          onChange={(e) => updateRow(cat.id, { enabled: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">
                          {cat.name}
                          {cat.is_deleted ? '（已停用）' : ''}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          总需求 {stat.total}
                          {stat.unmet > 0 && (
                            <span className="ml-1.5 font-medium text-rose-600">
                              · 未满足 {stat.unmet}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          className="input py-1 text-xs"
                          disabled={!row.enabled}
                          value={row.support_level}
                          onChange={(e) =>
                            updateRow(cat.id, { support_level: e.target.value as SupportLevel })
                          }
                        >
                          {(Object.keys(SUPPORT_LEVEL_LABEL) as SupportLevel[]).map((l) => (
                            <option key={l} value={l}>
                              {SUPPORT_LEVEL_LABEL[l]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-1">
                          <select
                            className="w-14 shrink-0 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-700 disabled:bg-slate-50"
                            disabled={!row.enabled}
                            value={row.currency}
                            onChange={(e) =>
                              updateRow(cat.id, { currency: e.target.value as CurrencyCode })
                            }
                          >
                            <option value="USD">$</option>
                            <option value="CNY">¥</option>
                          </select>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="如 1.2"
                            disabled={!row.enabled}
                            value={row.price_per_1k}
                            onChange={(e) => updateRow(cat.id, { price_per_1k: e.target.value })}
                            className="input py-1 text-xs"
                          />
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          placeholder="95"
                          disabled={!row.enabled}
                          value={row.success_rate}
                          onChange={(e) => updateRow(cat.id, { success_rate: e.target.value })}
                          className="input py-1 text-xs"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="6.5"
                          disabled={!row.enabled}
                          value={row.avg_latency_sec}
                          onChange={(e) => updateRow(cat.id, { avg_latency_sec: e.target.value })}
                          className="input py-1 text-xs"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <input
                          type="text"
                          placeholder="如：企业版加价 / 需代理"
                          disabled={!row.enabled}
                          value={row.note}
                          onChange={(e) => updateRow(cat.id, { note: e.target.value })}
                          className="input py-1 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
