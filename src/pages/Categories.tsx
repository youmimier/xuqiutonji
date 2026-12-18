import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/Modal';
import { supabase } from '../lib/supabase';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { INTERACTION_FORMS, KNOWN_RISK_PROVIDERS } from '../lib/v3Types';
import {
  CATEGORY_SUPPLY_LABEL,
  CATEGORY_SUPPLY_STYLE,
  buildCategoryInsights,
  formatPrice,
} from '../lib/intelligence';
import type { Category } from '../lib/types';

export default function Categories() {
  const {
    categories,
    records,
    vendors,
    capabilities,
    supplyReady,
    displayCurrency,
    usdToCny,
  } = useData();
  const { taxonomy, saveTaxonomyMeta } = useV3();
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [metaTarget, setMetaTarget] = useState<Category | null>(null);
  const [metaEn, setMetaEn] = useState('');
  const [metaProvider, setMetaProvider] = useState('');
  const [metaForm, setMetaForm] = useState('');
  const [metaAliasesText, setMetaAliasesText] = useState('');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);

  function openMetaModal(c: Category) {
    const m = taxonomy[c.id];
    setMetaTarget(c);
    setMetaEn(m?.en_name ?? '');
    setMetaProvider(m?.risk_provider ?? '');
    setMetaForm(m?.interaction_form ?? '');
    setMetaAliasesText((m?.aliases ?? []).join('、'));
  }

  function saveMeta() {
    if (!metaTarget) return;
    const aliases = metaAliasesText
      .split(/[,，、;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    saveTaxonomyMeta({
      category_id: metaTarget.id,
      en_name: metaEn.trim(),
      risk_provider: metaProvider.trim(),
      interaction_form: metaForm.trim(),
      aliases: [...new Set(aliases)],
    });
    setMetaTarget(null);
    flash('ok', `已更新「${metaTarget.name}」的别名与标准档案`);
  }

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) map.set(r.category_id, (map.get(r.category_id) ?? 0) + 1);
    return map;
  }, [records]);

  const supplyByCat = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof buildCategoryInsights>[number]
    >();
    if (!supplyReady) return map;
    const activeVendors = vendors.filter((v) => !v.is_archived);
    for (const item of buildCategoryInsights(
      categories,
      records,
      activeVendors,
      capabilities,
      displayCurrency,
      usdToCny,
    )) {
      map.set(item.category.id, item);
    }
    return map;
  }, [supplyReady, categories, records, vendors, capabilities, displayCurrency, usdToCny]);

  const active = categories.filter((c) => !c.is_deleted);
  const removed = categories.filter((c) => c.is_deleted);
  const maxOrder = categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
  const total = records.length;

  function flash(type: 'ok' | 'err', text: string) {
    setMessage({ type, text });
    window.setTimeout(() => setMessage(null), 3500);
  }

  async function addCategory() {
    const name = newName.trim();
    if (!name) return;
    if (active.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      flash('err', `分类「${name}」已存在`);
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from('categories')
      .insert({ name, sort_order: maxOrder + 1 });
    setBusy(false);
    if (error) {
      flash('err', error.message.includes('duplicate') ? `分类「${name}」已存在` : error.message);
      return;
    }
    setNewName('');
    flash('ok', `已新增分类「${name}」，录入选项和图表会自动更新`);
  }

  async function renameCategory() {
    if (!editing) return;
    const name = editName.trim();
    if (!name) return;
    setBusy(true);
    const { error } = await supabase.from('categories').update({ name }).eq('id', editing.id);
    setBusy(false);
    if (error) {
      flash('err', error.message.includes('duplicate') ? `已存在同名分类「${name}」` : error.message);
      return;
    }
    setEditing(null);
    flash('ok', '分类名称已更新');
  }

  async function removeCategory() {
    if (!deleting) return;
    setBusy(true);
    // 软删除：历史记录保留，仅从录入选项和统计选项中移除
    const { error } = await supabase
      .from('categories')
      .update({ is_deleted: true })
      .eq('id', deleting.id);
    setBusy(false);
    if (error) {
      flash('err', error.message);
      return;
    }
    const kept = counts.get(deleting.id) ?? 0;
    setDeleting(null);
    flash(
      'ok',
      kept > 0
        ? `已停用分类「${deleting.name}」，${kept} 条历史记录仍然保留并可查询`
        : `已删除分类「${deleting.name}」`,
    );
  }

  async function restoreCategory(c: Category) {
    setBusy(true);
    const { error } = await supabase
      .from('categories')
      .update({ is_deleted: false })
      .eq('id', c.id);
    setBusy(false);
    if (error) {
      flash('err', error.message.includes('duplicate') ? `已存在同名分类，请先改名` : error.message);
      return;
    }
    flash('ok', `已恢复分类「${c.name}」`);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">验证码类型</h1>
        <p className="mt-1 text-sm text-slate-500">
          统一管理公司验证码分类；作为「需求统计」与「上游平台能力矩阵」的关联枢纽，修改后全员实时同步
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg px-3 py-2 text-sm ring-1 ${
            message.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
              : 'bg-rose-50 text-rose-700 ring-rose-600/20'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="card p-4">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void addCategory();
          }}
        >
          <input
            className="input sm:max-w-xs"
            placeholder="新分类名称，例如「语音验证」"
            value={newName}
            maxLength={30}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={busy || !newName.trim()}>
            新增分类
          </button>
        </form>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">分类名称 / 英文名 / 别名</th>
                <th className="px-4 py-3 font-medium">风控厂商 / 交互形式</th>
                <th className="px-4 py-3 font-medium">需求数量</th>
                <th className="px-4 py-3 font-medium">占比</th>
                {supplyReady && (
                  <>
                    <th className="px-4 py-3 font-medium">上游供应状态</th>
                    <th className="px-4 py-3 font-medium">可用平台 / 最低千次价</th>
                  </>
                )}
                <th className="px-4 py-3 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {active.length === 0 && (
                <tr>
                  <td colSpan={supplyReady ? 7 : 5} className="px-4 py-12 text-center text-slate-400">
                    还没有分类，请先新增
                  </td>
                </tr>
              )}
              {active.map((c) => {
                const count = counts.get(c.id) ?? 0;
                const pct = total ? ((count / total) * 100).toFixed(1) : '0.0';
                const sup = supplyByCat.get(c.id);
                const meta = taxonomy[c.id];
                return (
                  <tr key={c.id} className="align-top hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      {meta?.en_name && (
                        <div className="text-[11px] text-slate-400">{meta.en_name}</div>
                      )}
                      {meta && meta.aliases.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {meta.aliases.slice(0, 4).map((a) => (
                            <span
                              key={a}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500"
                            >
                              {a}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-slate-700">{meta?.risk_provider || '—'}</div>
                      {meta?.interaction_form && (
                        <span className="mt-1 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">
                          {meta.interaction_form}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{count}</td>
                    <td className="px-4 py-3 text-slate-500">{pct}%</td>
                    {supplyReady && (
                      <>
                        <td className="whitespace-nowrap px-4 py-3">
                          {sup ? (
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${CATEGORY_SUPPLY_STYLE[sup.supplyState]}`}
                            >
                              {CATEGORY_SUPPLY_LABEL[sup.supplyState]}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-600">
                          {sup ? (
                            <>
                              <span>{sup.usableCapabilities.length} 家</span>
                              {sup.lowestPrice !== null && (
                                <span className="ml-2 text-slate-400">
                                  · {formatPrice(sup.lowestPrice, displayCurrency)} 起
                                </span>
                              )}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      </>
                    )}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openMetaModal(c)}
                        className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        别名/厂商
                      </button>
                      {supplyReady && (
                        <Link
                          to={`/sourcing?category=${c.id}`}
                          className="rounded px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                        >
                          比价选型
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(c);
                          setEditName(c.name);
                        }}
                        className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                      >
                        重命名
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(c)}
                        className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        删除
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {removed.length > 0 && (
        <div className="card">
          <button
            type="button"
            onClick={() => setShowDeleted((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-600"
          >
            <span>已停用的分类（{removed.length}）· 历史记录仍然保留</span>
            <span className="text-slate-400">{showDeleted ? '收起' : '展开'}</span>
          </button>
          {showDeleted && (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {removed.map((c) => (
                <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="text-slate-500">
                    {c.name}
                    <span className="ml-2 text-xs text-slate-400">
                      {counts.get(c.id) ?? 0} 条历史记录
                    </span>
                  </span>
                  <button
                    type="button"
                    className="rounded px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                    onClick={() => void restoreCategory(c)}
                    disabled={busy}
                  >
                    恢复使用
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        title="重命名分类"
        onClose={() => setEditing(null)}
        widthClass="max-w-md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
              取消
            </button>
            <button type="button" className="btn-primary" onClick={() => void renameCategory()} disabled={busy}>
              保存
            </button>
          </>
        }
      >
        <label className="label" htmlFor="rename">
          分类名称
        </label>
        <input
          id="rename"
          className="input"
          value={editName}
          maxLength={30}
          autoFocus
          onChange={(e) => setEditName(e.target.value)}
        />
        <p className="mt-2 text-xs text-slate-400">改名后，历史记录会自动归到新名称下。</p>
      </Modal>

      <Modal
        open={Boolean(metaTarget)}
        title={`标准档案与别名 · ${metaTarget?.name ?? ''}`}
        subtitle="用于全局搜索、新类型发现自动查重与风控厂商归一化"
        onClose={() => setMetaTarget(null)}
        widthClass="max-w-lg"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setMetaTarget(null)}>
              取消
            </button>
            <button type="button" className="btn-primary" onClick={saveMeta}>
              保存标准档案
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div>
            <label className="label">英文标准名</label>
            <input
              className="input"
              placeholder="例如 Press & Hold (HUMAN / PerimeterX)"
              value={metaEn}
              onChange={(e) => setMetaEn(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">关联风控厂商</label>
              <input
                className="input"
                list="cat-risk-providers"
                placeholder="例如 Imperva / GeeTest"
                value={metaProvider}
                onChange={(e) => setMetaProvider(e.target.value)}
              />
              <datalist id="cat-risk-providers">
                {KNOWN_RISK_PROVIDERS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label">标准交互形式</label>
              <select
                className="input"
                value={metaForm}
                onChange={(e) => setMetaForm(e.target.value)}
              >
                <option value="">未指定</option>
                {INTERACTION_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">别名 / 同义词（用逗号、顿号或换行分隔）</label>
            <textarea
              rows={3}
              className="input resize-y"
              placeholder="例如：PerimeterX、PX、按住验证、Press and Hold"
              value={metaAliasesText}
              onChange={(e) => setMetaAliasesText(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        title="删除分类"
        onClose={() => setDeleting(null)}
        widthClass="max-w-md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDeleting(null)}>
              取消
            </button>
            <button type="button" className="btn-danger" onClick={() => void removeCategory()} disabled={busy}>
              确认删除
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          分类「<span className="font-medium text-slate-900">{deleting?.name}</span>」下有{' '}
          <span className="font-medium text-slate-900">{deleting ? counts.get(deleting.id) ?? 0 : 0}</span>{' '}
          条记录。删除后该分类不再出现在录入选项中，但历史记录会完整保留，仍可查询统计。
        </p>
      </Modal>
    </div>
  );
}
