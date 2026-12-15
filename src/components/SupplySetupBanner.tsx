import { useState } from 'react';
import { SUPPLY_HUB_MIGRATION_SQL } from '../lib/intelligence';
import { useData } from '../lib/store';

export default function SupplySetupBanner({ compact = false }: { compact?: boolean }) {
  const { refresh } = useData();
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [expanded, setExpanded] = useState(!compact);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(SUPPLY_HUB_MIGRATION_SQL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setExpanded(true);
    }
  }

  async function recheck() {
    setChecking(true);
    await refresh();
    setChecking(false);
  }

  return (
    <div className="card border-amber-200 bg-amber-50/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">
              !
            </span>
            <h2 className="text-sm font-semibold text-slate-900">
              供应链情报模块尚未初始化数据库表
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            原有客户需求统计数据不受任何影响。请打开 Supabase 控制台 →{' '}
            <strong className="font-medium text-slate-800">SQL Editor → New query</strong>，粘贴并执行一次
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-700 ring-1 ring-slate-200">
              supabase/supply-hub-migration.sql
            </code>
            即可启用上游平台库、报价矩阵与实测稳定性追踪。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary text-xs" onClick={() => void copySql()}>
            {copied ? '已复制升级 SQL' : '一键复制 SQL'}
          </button>
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => void recheck()}
            disabled={checking}
          >
            {checking ? '检测中…' : '已执行，重新检测'}
          </button>
          {compact && (
            <button
              type="button"
              className="text-xs text-slate-500 underline hover:text-slate-700"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? '收起 SQL' : '查看 SQL'}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <pre className="mt-4 max-h-64 overflow-auto rounded-lg bg-slate-900 p-3.5 text-[11px] leading-relaxed text-slate-100">
          {SUPPLY_HUB_MIGRATION_SQL}
        </pre>
      )}
    </div>
  );
}
