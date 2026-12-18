import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { uploadScreenshot } from '../lib/supabase';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { findSimilarRecords, suggestCandidateCategories } from '../lib/aiAssist';
import { buildTypeStats } from '../lib/radar';
import {
  SCENARIOS,
  SUPPORT_STATUS_LABEL,
  SUPPORT_STATUS_STYLE,
  TYPE_CATEGORIES,
  type SupportStatus,
} from '../lib/types';

interface Result {
  name: string;
  isNew: boolean;
  mentions: number;
  status: SupportStatus;
}

export default function Submit() {
  const { categories, records, votes, submitDemand } = useData();
  const { taxonomy, findSimilarCategories } = useV3();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [scenario, setScenario] = useState('登录');
  const [contact, setContact] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const active = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);
  const stats = useMemo(() => buildTypeStats(records, votes), [records, votes]);

  const matched = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!q) return null;
    const direct = active.find((c) => c.name.toLowerCase() === q);
    if (direct) return direct;
    // 命中别名或英文名时也视为已归类标准类型
    for (const c of active) {
      const meta = taxonomy[c.id];
      if (!meta) continue;
      if (meta.en_name && meta.en_name.toLowerCase() === q) return c;
      if (meta.aliases.some((a) => a.toLowerCase() === q)) return c;
    }
    return null;
  }, [name, active, taxonomy]);

  const similarCats = useMemo(
    () => (matched ? [] : findSimilarCategories(name)),
    [name, matched, findSimilarCategories],
  );

  const aiHints = useMemo(
    () =>
      suggestCandidateCategories(
        `${name} ${website} ${description}`,
        categories,
        taxonomy,
      ).filter((h) => h.category.id !== matched?.id),
    [name, website, description, categories, taxonomy, matched],
  );

  const similarRecords = useMemo(
    () =>
      findSimilarRecords(
        {
          customer_account: contact,
          website,
          category_id: matched?.id ?? '',
        },
        records,
      ),
    [contact, website, matched, records],
  );

  const hot = useMemo(
    () =>
      active
        .map((c) => ({ c, s: stats.get(c.id) ?? { mentions: 0, customers: 0, votes: 0, lastAt: null } }))
        .filter((x) => x.s.mentions > 0)
        .sort((a, b) => b.s.mentions - a.s.mentions)
        .slice(0, 5),
    [active, stats],
  );

  function onPickFile(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('请选择图片文件');
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setError('图片不能超过 8MB');
      return;
    }
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setError('请填写验证码名称或服务商');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let screenshotPath: string | null = null;
      if (file) screenshotPath = await uploadScreenshot(file);

      const res = await submitDemand({
        name: matched ? matched.name : n,
        category: matched?.category ?? category,
        website,
        description,
        scenario,
        contact,
        screenshot_path: screenshotPath,
      });
      if (res.error || !res.data) {
        setError(res.error ?? '提交失败，请稍后重试');
        return;
      }
      const s = stats.get(res.data.category.id);
      setResult({
        name: res.data.category.name,
        isNew: res.data.isNew,
        mentions: res.data.isNew ? 1 : (s?.mentions ?? 0) + 1,
        status: res.data.category.support_status,
      });
      setName('');
      setCategory('');
      setWebsite('');
      setDescription('');
      setContact('');
      setFile(null);
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            02 需求中心 · 内部快捷入口
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            内部需求快速登记
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            客服、商务与运营约 1 分钟完成登记；自动匹配类型别名、特征指纹与历史相似需求，避免重复建类。
          </p>
        </div>
        <Link to="/discover" className="btn-ghost text-xs">
          发现全新未知类型？前往发现中心 →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <div className="card p-5 sm:p-7">
          {result ? (
            <div className="py-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-slate-900">已收到！</h2>
              <p className="mt-2 text-sm text-slate-600">
                {result.isNew ? '已创建新的验证类型' : '已合并到已有类型'}：
                <span className="font-medium text-slate-900">{result.name}</span>
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${SUPPORT_STATUS_STYLE[result.status]}`}
                >
                  {SUPPORT_STATUS_LABEL[result.status]}
                </span>
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/20">
                  累计 {result.mentions} 次提及
                </span>
              </div>
              <p className="mx-auto mt-5 max-w-md text-xs leading-relaxed text-slate-400">
                收集需求不等于承诺支持。我们会先做技术评估，再决定是否纳入规划，状态变化会显示在需求墙上。
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Link to="/wall" className="btn-primary">
                  查看内部需求池
                </Link>
                <Link to="/records" className="btn-ghost">
                  查看需求记录
                </Link>
                <button type="button" className="btn-ghost" onClick={() => setResult(null)}>
                  再登记一条
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="label" htmlFor="name">
                  验证码名称或服务商 <span className="text-rose-500">*</span>
                </label>
                <input
                  id="name"
                  className="input"
                  list="captcha-types"
                  autoComplete="off"
                  placeholder="例如 DataDome、Cloudflare、极验"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <datalist id="captcha-types">
                  {active.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
                {matched && (
                  <div className="mt-2 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700 ring-1 ring-brand-600/15">
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="8" cy="8" r="6" />
                      <path d="M8 5v3.5M8 11h.01" strokeLinecap="round" />
                    </svg>
                    已匹配标准类型「{matched.name}」，提交后自动归并计数（当前 {stats.get(matched.id)?.mentions ?? 0} 次提及）
                  </div>
                )}
                {!matched && similarCats.length > 0 && (
                  <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-600/20">
                    <div className="font-medium">检测到库内相似类型（点击可直接归并，避免重复建类）：</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {similarCats.map((hit) => (
                        <button
                          key={hit.category.id}
                          type="button"
                          onClick={() => setName(hit.category.name)}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
                        >
                          采用「{hit.category.name}」（{hit.reason}）
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="category">
                    类型分类
                  </label>
                  <select
                    id="category"
                    className="input"
                    value={matched?.category ?? category}
                    disabled={Boolean(matched)}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">请选择（默认「其他」）</option>
                    {TYPE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="scenario">
                    使用场景
                  </label>
                  <select id="scenario" className="input" value={scenario} onChange={(e) => setScenario(e.target.value)}>
                    {SCENARIOS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="website">
                  目标网站（可选）
                </label>
                <input
                  id="website"
                  className="input"
                  placeholder="例如 ticketmaster.com"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div>
                <label className="label" htmlFor="description">
                  验证类型描述
                </label>
                <textarea
                  id="description"
                  rows={3}
                  className="input resize-y"
                  placeholder="它长什么样？出现在哪个环节？有什么特征？"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="label">验证截图（可选）</label>
                {preview ? (
                  <div className="relative inline-block">
                    <img src={preview} alt="验证截图预览" className="max-h-40 rounded-lg border border-slate-200 object-contain" />
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setPreview(null);
                      }}
                      className="absolute -right-2 -top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] text-white"
                    >
                      移除
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-24 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 text-sm text-slate-500 transition hover:border-brand-500 hover:text-brand-600"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M12 16V4m0 0L7 9m5-5l5 5M4 20h16" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    点击上传截图
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => onPickFile(e.target.files?.[0])}
                />
              </div>

              <div>
                <label className="label" htmlFor="contact">
                  联系方式（可选）
                </label>
                <input
                  id="contact"
                  className="input"
                  placeholder="邮箱 / 微信，方便我们回访"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />
              </div>

              {aiHints.length > 0 && (
                <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-700 ring-1 ring-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      候选类型推荐（{aiHints[0].statusLabel}）
                    </span>
                    <span className="text-[11px] text-slate-400">基于关键词/请求头特征，请人工确认</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {aiHints.map((h) => (
                      <button
                        key={h.category.id}
                        type="button"
                        onClick={() => setName(h.category.name)}
                        className="rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 ring-1 ring-slate-200 hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                      >
                        采纳「{h.category.name}」· {h.matchedSignals[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {similarRecords.length > 0 && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-600/20">
                  <div className="font-semibold">
                    提醒：已存在 {similarRecords.length} 条相似需求记录（如属同一客户重复工单，建议去「需求记录」核对或合并）：
                  </div>
                  <ul className="mt-1 space-y-0.5 text-[11px]">
                    {similarRecords.slice(0, 3).map(({ record, reason }) => (
                      <li key={record.id}>
                        • {record.record_date} · {record.website || record.customer_account || '未填网站'}（{reason}）
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {error && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-600/20">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-400">收集需求不等于承诺支持，我们会评估后再更新状态。</p>
                <button type="submit" className="btn-primary px-6" disabled={busy}>
                  {busy ? '提交中…' : '提交需求'}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">需求热度</h2>
              <span className="text-[11px] text-slate-400">实时统计</span>
            </div>
            <p className="mb-4 text-xs text-slate-500">近期用户最关注的验证类型</p>
            {hot.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">还没有需求数据</p>
            ) : (
              <ol className="space-y-3">
                {hot.map(({ c, s }, i) => (
                  <li key={c.id} className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        i === 0 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-400">{s.mentions} 次提及</div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_STATUS_STYLE[c.support_status]}`}
                    >
                      {SUPPORT_STATUS_LABEL[c.support_status]}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">统计口径说明</div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              每一条登记都会分别计入「需求记录数」和「独立客户数」，并联动「供需匹配选型」与「产品决策路线图」评分。若遇到市场上全新出现的验证码，建议同步登记至
              <Link to="/discover" className="mx-1 font-medium text-brand-600 hover:underline">
                新类型发现中心
              </Link>
              。
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
