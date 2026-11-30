import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData, type Notice } from '../lib/store';
import { playChime, showDesktopNotification } from '../lib/notify';

const LIFETIME = { other: 8000, mine: 5000 };

function Toast({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const navigate = useNavigate();

  return (
    <div
      className={`toast-in pointer-events-auto w-80 overflow-hidden rounded-xl border bg-white shadow-lg ${
        notice.mine ? 'border-emerald-200' : 'border-brand-200'
      }`}
    >
      <div className="flex items-start gap-3 p-3.5">
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            notice.mine ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600'
          }`}
        >
          {notice.mine ? (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 8.5l3.2 3.2L13 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path
                d="M8 2a4 4 0 0 0-4 4v2.5L2.8 11h10.4L12 8.5V6a4 4 0 0 0-4-4ZM6.6 13a1.5 1.5 0 0 0 2.8 0"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>

        <button
          type="button"
          onClick={() => {
            navigate('/records');
            onClose();
          }}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-center gap-1.5">
            <span className={`text-sm font-semibold ${notice.mine ? 'text-emerald-700' : 'text-slate-900'}`}>
              {notice.title}
            </span>
            {!notice.mine && (
              <span className="rounded bg-brand-600 px-1 py-px text-[10px] font-medium text-white">新</span>
            )}
          </div>
          <div className="mt-0.5 truncate text-sm text-slate-700">
            {notice.account} · {notice.categoryName}
          </div>
          {notice.description && (
            <div className="mt-0.5 line-clamp-2 text-xs text-slate-400">{notice.description}</div>
          )}
          <div className="mt-1 text-[11px] text-slate-400">
            {new Date(notice.at).toLocaleTimeString('zh-CN', { hour12: false })}
          </div>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="-mr-1 -mt-1 shrink-0 rounded p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500"
          aria-label="关闭提醒"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function Notifications() {
  const { notices, dismissNotice } = useData();
  const seen = useRef<Set<string>>(new Set());

  // 新提醒出现时响一声；页面在后台时同时发系统通知
  useEffect(() => {
    const fresh = notices.filter((n) => !seen.current.has(n.key));
    if (fresh.length === 0) return;
    fresh.forEach((n) => seen.current.add(n.key));
    playChime();
    // 系统通知只针对别人新增的记录，自己刚保存的不再打扰
    const incoming = fresh.filter((n) => !n.mine);
    if (incoming.length > 0) {
      const latest = incoming[0];
      showDesktopNotification(
        latest.title,
        `${latest.account} · ${latest.categoryName}`,
      );
    }
  }, [notices]);

  // 每条提醒单独计时，到点自动收起
  useEffect(() => {
    if (notices.length === 0) return;
    const timers = notices.map((n) =>
      window.setTimeout(() => dismissNotice(n.key), n.mine ? LIFETIME.mine : LIFETIME.other),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [notices, dismissNotice]);

  if (notices.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-16 z-40 flex flex-col items-end gap-2">
      {notices.map((n) => (
        <Toast key={n.key} notice={n} onClose={() => dismissNotice(n.key)} />
      ))}
    </div>
  );
}
