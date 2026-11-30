import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useData } from '../lib/store';
import Notifications from './Notifications';
import NotificationSettings from './NotificationSettings';

const NAV = [
  {
    to: '/',
    label: '数据总览',
    icon: (
      <path d="M3 13h4v7H3v-7Zm5-9h4v16H8V4Zm5 5h4v11h-4V9Z" fill="currentColor" />
    ),
  },
  {
    to: '/records',
    label: '需求记录',
    icon: (
      <path
        d="M5 3h9l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm8 1.5V8h3.5L13 4.5ZM7 12h8M7 16h5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  {
    to: '/categories',
    label: '分类管理',
    icon: (
      <path
        d="M4 5h6v6H4V5Zm10 0h6v6h-6V5ZM4 15h6v4H4v-4Zm10-2h6v6h-6v-6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    ),
  },
];

function SyncBadge() {
  const { lastSync, loading, error } = useData();
  if (error) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-rose-600/20">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        同步异常
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20">
      <span className={`h-1.5 w-1.5 rounded-full bg-emerald-500 ${loading ? 'animate-pulse' : ''}`} />
      {loading
        ? '同步中…'
        : lastSync
          ? `实时同步 · ${new Date(lastSync).toLocaleTimeString('zh-CN', { hour12: false })}`
          : '实时同步'}
    </span>
  );
}

export default function Layout() {
  const { unread, clearUnread } = useData();
  const location = useLocation();

  // 打开「需求记录」即视为已读
  useEffect(() => {
    if (location.pathname === '/records') clearUnread();
  }, [location.pathname, clearUnread]);

  // 标签页标题带上未读数，切到别的标签也能看到有新数据
  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) 客户需求统计` : '客户需求统计';
  }, [unread]);

  const navItem = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen bg-white">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-200 bg-slate-50 md:flex">
        <div className="flex h-14 items-center gap-2 border-b border-slate-200 px-5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
            需
          </div>
          <span className="text-sm font-semibold text-slate-900">客户需求统计</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={navItem}>
              <svg width="18" height="18" viewBox="0 0 24 24" className="shrink-0">
                {item.icon}
              </svg>
              {item.label}
              {item.to === '/records' && unread > 0 && (
                <span className="ml-auto rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3">
          <div className="px-2 text-xs leading-relaxed text-slate-400">
            内部公开访问
            <br />
            多人实时同步
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
              需
            </div>
            <span className="text-sm font-semibold">客户需求统计</span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-3">
            <SyncBadge />
            <NotificationSettings />
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2 md:hidden">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                }`
              }
            >
              {item.label}
              {item.to === '/records' && unread > 0 && (
                <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-rose-500 align-middle" />
              )}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>

      <Notifications />
    </div>
  );
}
