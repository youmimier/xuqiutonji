import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/Modal';
import Screenshot from '../components/Screenshot';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { buildTypeStats, emptyStats, fmtDateTime } from '../lib/radar';
import {
  PRODUCT_STATUS_LABEL,
  PRODUCT_STEPS,
  SUPPORT_STATUS_LABEL,
  SUPPORT_STATUS_STYLE,
  TECH_STATUS_LABEL,
  type Category,
  type SupportStatus,
} from '../lib/types';

type SortKey = 'hot' | 'votes' | 'latest';

const FILTERS: { id: 'all' | SupportStatus; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'supported', label: '已支持' },
  { id: 'evaluating', label: '评估中' },
  { id: 'unsupported', label: '暂不支持' },
];

export default function Wall() {
  const { categories, records, votes, voterId, toggleVote } = useData();
  const { taxonomy } = useV3();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | SupportStatus>('all');
  const [sort, setSort] = useState<SortKey>('hot');
  const [detail, setDetail] = useState<Category | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const active = useMemo(() => categories.filter((c) => !c.is_deleted), [categories]);
  const stats = useMemo(() => buildTypeStats(records, votes), [records, votes]);
  const myVotes = useMemo(
    () => new Set(votes.filter((v) => v.voter_id === voterId).map((v) => v.category_id)),
    [votes, voterId],
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = active
      .map((c) => ({ c, s: stats.get(c.id) ?? emptyStats(), meta: taxonomy[c.id] }))
      .filter(({ c, meta }) => {
        if (filter !== 'all' && c.support_status !== filter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          (meta?.en_name ?? '').toLowerCase().includes(q) ||
          (meta?.risk_provider ?? '').toLowerCase().includes(q) ||
          (meta?.aliases ?? []).some((a) => a.toLowerCase().includes(q))
        );
      });
    rows.sort((a, b) => {
      if (sort === 'votes') return b.s.votes - a.s.votes;
      if (sort === 'latest') return (b.s.lastAt ?? '').localeCompare(a.s.lastAt ?? '');
      return b.s.mentions - a.s.mentions;
    });
    return rows;
  }, [active, stats, taxonomy, query, filter, sort]);

  const detailStats = detail ? stats.get(detail.id) ?? emptyStats() : null;
  const detailSubs = useMemo(() => {
    if (!detail) return [];
    return records
      .filter((r) => r.category_id === detail.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 12);
  }, [detail, records]);

  async function onVote(id: string) {
    setBusyId(id);
    await toggleVote(id);
    setBusyId(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">内部需求池</h1>
          <p className="mt-1 text-sm text-slate-500">
            共 {active.length} 种验证类型 · 相同需求已自动合并 · 仅限内部关注与评估，不对外公开客户隐私数据
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input w-64"
            placeholder="搜索验证类型、别名或风控厂商…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="hot">按热度</option>
            <option value="votes">按投票</option>
            <option value="latest">按最新</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              filter === f.id
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card py-20 text-center text-sm text-slate-400">没有找到匹配的验证类型</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map(({ c, s, meta }) => {
            const voted = myVotes.has(c.id);
            return (
              <div key={c.id} className="card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-slate-900">{c.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      <span>{c.category}</span>
                      {meta?.risk_provider && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {meta.risk_provider}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${SUPPORT_STATUS_STYLE[c.support_status]}`}
                  >
                    {SUPPORT_STATUS_LABEL[c.support_status]}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 min-h-[2.6rem] text-xs leading-relaxed text-slate-500">
                  {c.description || '暂无描述'}
                </p>

                <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                  <span>
                    提及 <b className="text-sm font-semibold text-slate-900">{s.mentions}</b>
                  </span>
                  <span>
                    客户 <b className="text-sm font-semibold text-slate-900">{s.customers}</b>
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => void onVote(c.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      voted
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700'
                    }`}
                  >
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor">
                      <path d="M6 1.5L10.5 8H1.5L6 1.5Z" />
                    </svg>
                    {voted ? '已投票' : '投票'} {s.votes}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetail(c)}
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    查看详情 →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        title={detail?.name ?? '验证类型详情'}
        subtitle={detail ? `${detail.category} · ${SUPPORT_STATUS_LABEL[detail.support_status]}` : undefined}
        onClose={() => setDetail(null)}
      >
        {detail && detailStats && (
          <div className="p-6 sm:p-7">
            <div className="pr-10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/20">
                  {detail.category}
                </span>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${SUPPORT_STATUS_STYLE[detail.support_status]}`}
                >
                  {SUPPORT_STATUS_LABEL[detail.support_status]}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-500">{detail.description || '暂无描述'}</p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: '用户提及次数', value: detailStats.mentions },
                { label: '涉及客户数', value: detailStats.customers },
                { label: '投票数', value: detailStats.votes },
                { label: '最近提及', value: fmtDateTime(detailStats.lastAt) },
              ].map((x) => (
                <div key={x.label} className="rounded-xl bg-slate-50 p-4">
                  <div className="text-xs text-slate-500">{x.label}</div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{x.value}</div>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <div className="mb-2 text-xs font-medium text-slate-500">产品更新状态</div>
              <div className="flex items-center gap-1.5">
                {PRODUCT_STEPS.map((step, i) => {
                  const activeStep = PRODUCT_STEPS.indexOf(detail.product_status) >= i;
                  return (
                    <div
                      key={step}
                      className={`flex-1 rounded-full px-2 py-1.5 text-center text-xs font-medium ${
                        activeStep ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {PRODUCT_STATUS_LABEL[step]}
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>技术评估：{TECH_STATUS_LABEL[detail.tech_status]} · 收集需求不等于承诺支持</span>
                <div className="flex items-center gap-3">
                  <Link
                    to={`/sourcing?category=${detail.id}`}
                    onClick={() => setDetail(null)}
                    className="font-medium text-brand-600 hover:underline"
                  >
                    查看上游匹配 →
                  </Link>
                  <Link
                    to="/roadmap"
                    onClick={() => setDetail(null)}
                    className="font-medium text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    路线图决策 →
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs font-medium text-slate-500">
                  已合并的相同需求（{detailStats.mentions} 条）
                </div>
                <button
                  type="button"
                  disabled={busyId === detail.id}
                  onClick={() => void onVote(detail.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    myVotes.has(detail.id)
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700'
                  }`}
                >
                  {myVotes.has(detail.id) ? '已投票' : '投票支持'} {detailStats.votes}
                </button>
              </div>
              {detailSubs.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">还没有提交记录</p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {detailSubs.map((r) => (
                    <div key={r.id} className="rounded-xl bg-slate-50 p-3.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {r.scenario && (
                          <span className="rounded-full bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
                            {r.scenario}
                          </span>
                        )}
                        {r.website && <span>{r.website}</span>}
                        <span className="ml-auto">{fmtDateTime(r.created_at)}</span>
                      </div>
                      {r.description && <p className="mt-1.5 text-sm text-slate-700">{r.description}</p>}
                      {r.screenshot_path && (
                        <div className="mt-2">
                          <Screenshot path={r.screenshot_path} className="h-20 w-28" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
