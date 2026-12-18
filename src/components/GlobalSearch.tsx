import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';

interface SearchHit {
  key: string;
  group: '验证类型' | '上游供应商' | '需求记录' | '新类型发现';
  title: string;
  subtitle: string;
  to: string;
}

export default function GlobalSearch() {
  const { categories, vendors, records } = useData();
  const { taxonomy, discoveries } = useV3();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    // 1. 验证类型（含别名、英文名、风控厂商）
    for (const c of categories) {
      if (c.is_deleted) continue;
      const meta = taxonomy[c.id];
      const hay = [
        c.name,
        c.category,
        c.description,
        meta?.en_name ?? '',
        meta?.risk_provider ?? '',
        meta?.interaction_form ?? '',
        ...(meta?.aliases ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          key: `cat-${c.id}`,
          group: '验证类型',
          title: c.name,
          subtitle: meta?.risk_provider || meta?.en_name || c.category || '查看上游比价',
          to: `/sourcing?category=${c.id}`,
        });
      }
      if (hits.length >= 6) break;
    }

    // 2. 上游供应商
    let vCount = 0;
    for (const v of vendors) {
      if (v.is_archived) continue;
      const hay = [v.name, v.summary, v.pros, v.payment_methods, v.batch ?? '']
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          key: `ven-${v.id}`,
          group: '上游供应商',
          title: v.name,
          subtitle: v.summary.slice(0, 48) || v.website,
          to: '/vendors',
        });
        vCount += 1;
        if (vCount >= 5) break;
      }
    }

    // 3. 新类型发现队列
    let dCount = 0;
    for (const d of discoveries) {
      const hay = [d.proposed_name, d.target_website, d.risk_provider, d.description]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          key: `disc-${d.id}`,
          group: '新类型发现',
          title: d.proposed_name,
          subtitle: d.target_website || d.description.slice(0, 40),
          to: '/discover',
        });
        dCount += 1;
        if (dCount >= 3) break;
      }
    }

    // 4. 需求记录
    let rCount = 0;
    const catName = new Map(categories.map((c) => [c.id, c.name]));
    for (const r of records) {
      const hay = [r.customer_account, r.website, r.description, r.remark]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          key: `rec-${r.id}`,
          group: '需求记录',
          title: `${r.customer_account || '无账号'} · ${catName.get(r.category_id) ?? '未知类型'}`,
          subtitle: r.website ? `${r.website} · ${r.description.slice(0, 32)}` : r.description.slice(0, 44),
          to: `/records?category=${r.category_id}`,
        });
        rCount += 1;
        if (rCount >= 4) break;
      }
    }

    return hits;
  }, [query, categories, taxonomy, vendors, discoveries, records]);

  return (
    <div ref={wrapRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="pointer-events-none absolute left-3 text-slate-400"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="搜索验证类型、别名、供应商、客户或网站…"
          className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-1.5 pl-9 pr-14 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/15"
        />
        <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
          ⌘K
        </kbd>
      </div>

      {open && query.trim() && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-96 overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {results.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              未找到匹配「{query}」的类型、供应商或需求记录
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {results.map((hit) => (
                <li key={hit.key}>
                  <button
                    type="button"
                    onClick={() => {
                      navigate(hit.to);
                      setOpen(false);
                      setQuery('');
                    }}
                    className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-900">{hit.title}</div>
                      {hit.subtitle && (
                        <div className="mt-0.5 truncate text-[11px] text-slate-400">
                          {hit.subtitle}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                      {hit.group}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
