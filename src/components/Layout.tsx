import { useEffect, useMemo } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useData } from '../lib/store';
import { useV3 } from '../lib/v3Store';
import { ROLE_LABEL, type UserRole } from '../lib/rbac';
import { buildCategoryInsights } from '../lib/intelligence';
import GlobalSearch from './GlobalSearch';
import Notifications from './Notifications';
import NotificationSettings from './NotificationSettings';

interface NavItem {
  to: string;
  label: string;
  icon: JSX.Element;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: '01 总览',
    items: [
      {
        to: '/',
        label: '总览 Dashboard',
        icon: <path d="M3 13h4v7H3v-7Zm5-9h4v16H8V4Zm5 5h4v11h-4V9Z" fill="currentColor" />,
      },
    ],
  },
  {
    title: '02 需求中心',
    items: [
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
        to: '/submit',
        label: '内部需求登记',
        icon: (
          <path
            d="M12 5v14M5 12h14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        ),
      },
      {
        to: '/wall',
        label: '内部需求池',
        icon: (
          <path
            d="M4 5h7v6H4V5Zm9 0h7v6h-7V5ZM4 13h7v6H4v-6Zm9 0h7v6h-7v-6Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        ),
      },
    ],
  },
  {
    title: '03 验证类型雷达',
    items: [
      {
        to: '/discover',
        label: '新类型发现',
        icon: (
          <path
            d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        ),
      },
      {
        to: '/categories',
        label: '验证类型库',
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
      {
        to: '/radar',
        label: '需求分析雷达',
        icon: (
          <path
            d="M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l7-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      },
    ],
  },
  {
    title: '04 供应链中心',
    items: [
      {
        to: '/sourcing',
        label: '供需匹配选型',
        icon: (
          <path
            d="M4 7h6M14 7h6M10 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM4 17h10M18 17h2M14 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM12 9v3l4 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      },
      {
        to: '/vendors',
        label: '上游平台库',
        icon: (
          <path
            d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v3A2.5 2.5 0 0 1 17.5 12h-11A2.5 2.5 0 0 1 4 9.5v-3Zm0 8A2.5 2.5 0 0 1 6.5 12h11a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-3ZM8 8h.01M8 16h.01"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      },
      {
        to: '/benchmarks',
        label: '实测稳定性',
        icon: (
          <path
            d="M3 12h4l2.5-6 4 12 2.5-6H21"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      },
    ],
  },
  {
    title: '05 决策与规划',
    items: [
      {
        to: '/roadmap',
        label: '路线图与决策',
        icon: (
          <path
            d="M4 6h7M4 12h12M4 18h9M16 5l3 3-3 3M17 15l3 3-3 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((g) => g.items);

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
  const {
    unread,
    clearUnread,
    categories,
    records,
    vendors,
    capabilities,
    supplyReady,
    displayCurrency,
    usdToCny,
  } = useData();
  const { pendingDiscoveryCount, role, setRole, permissions, v3Mode } = useV3();
  const location = useLocation();

  const gapCount = useMemo(() => {
    if (!supplyReady) return 0;
    const insights = buildCategoryInsights(
      categories,
      records,
      vendors,
      capabilities,
      displayCurrency,
      usdToCny,
    );
    return insights.filter((i) => i.supplyState === 'gap' && i.unmetDemands > 0).length;
  }, [supplyReady, categories, records, vendors, capabilities, displayCurrency, usdToCny]);

  useEffect(() => {
    if (location.pathname === '/records') clearUnread();
  }, [location.pathname, clearUnread]);

  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) 用户需求统计` : '用户需求统计';
  }, [unread]);

  const navItem = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
      isActive
        ? 'bg-slate-900 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen bg-slate-50/40">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
              需
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold leading-tight text-slate-900">
                用户需求统计
              </div>
              <div className="text-[10px] font-medium text-slate-400">Intelligence 3.0</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto p-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.to === '/'} className={navItem}>
                    <svg width="16" height="16" viewBox="0 0 24 24" className="shrink-0 opacity-85">
                      {item.icon}
                    </svg>
                    <span className="truncate">{item.label}</span>
                    {item.to === '/records' && unread > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                    {item.to === '/discover' && pendingDiscoveryCount > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-800">
                        {pendingDiscoveryCount}待审
                      </span>
                    )}
                    {item.to === '/sourcing' && gapCount > 0 && (
                      <span
                        className="ml-auto shrink-0 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-rose-700"
                        title={`${gapCount} 个验证码类型存在未满足的供应缺口`}
                      >
                        {gapCount}缺口
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-400 ring-1 ring-slate-200/70">
            <div className="flex items-center gap-1.5 font-medium text-slate-600">
              <span
                className={`h-1.5 w-1.5 rounded-full ${v3Mode === 'cloud' ? 'bg-emerald-500' : 'bg-amber-400'}`}
              />
              {v3Mode === 'cloud' ? '3.0 云端实时同步' : '3.0 本地暂存模式'}
            </div>
            <div className="mt-0.5">
              {v3Mode === 'cloud'
                ? '需求发现 → 核验实测 → 路线图'
                : '执行 v3-migration.sql 开启多人云同步'}
            </div>
            <div>构建 {__BUILD_TIME__.slice(5, 16)}</div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
              需
            </div>
            <span className="text-sm font-semibold">用户需求统计</span>
          </div>
          <div className="hidden min-w-0 flex-1 md:block">
            <GlobalSearch />
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <label
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 sm:inline-flex"
              title={
                permissions.canViewCustomerPrivacy
                  ? '当前角色可查看完整客户账号'
                  : '当前角色已自动脱敏客户账号，符合最小必要权限原则'
              }
            >
              <span className="text-[11px] text-slate-400">视角</span>
              <select
                aria-label="角色权限视角"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="bg-transparent text-xs font-medium text-slate-700 outline-none"
              >
                {(Object.keys(ROLE_LABEL) as UserRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
              {!permissions.canViewCustomerPrivacy && (
                <span className="rounded bg-slate-200 px-1 py-0.5 text-[10px] font-medium text-slate-600">
                  已脱敏
                </span>
              )}
            </label>
            <SyncBadge />
            <NotificationSettings />
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
          {FLAT_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  isActive ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`
              }
            >
              {item.label}
              {item.to === '/records' && unread > 0 && (
                <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-rose-500 align-middle" />
              )}
              {item.to === '/discover' && pendingDiscoveryCount > 0 && (
                <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" />
              )}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 px-4 py-6 md:px-8 md:py-7">
          <Outlet />
        </main>
      </div>

      <Notifications />
    </div>
  );
}
