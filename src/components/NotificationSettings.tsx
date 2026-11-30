import { useEffect, useRef, useState } from 'react';
import {
  desktopEnabled,
  desktopPermission,
  desktopSupported,
  playChime,
  requestDesktopPermission,
  setDesktopEnabled,
  setSoundEnabled,
  showDesktopNotification,
  soundEnabled,
} from '../lib/notify';

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? 'bg-brand-600' : 'bg-slate-300'}`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
          on ? 'left-[18px]' : 'left-0.5'
        }`}
      />
    </button>
  );
}

export default function NotificationSettings() {
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(soundEnabled());
  const [desktop, setDesktop] = useState(desktopEnabled());
  const [perm, setPerm] = useState(desktopPermission());
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function toggleSound() {
    const next = !sound;
    setSoundEnabled(next);
    setSound(next);
    if (next) playChime();
  }

  async function toggleDesktop() {
    if (desktop) {
      setDesktopEnabled(false);
      setDesktop(false);
      return;
    }
    const granted = await requestDesktopPermission();
    setPerm(desktopPermission());
    setDesktopEnabled(granted);
    setDesktop(granted);
  }

  async function testDesktop() {
    const granted = await requestDesktopPermission();
    setPerm(desktopPermission());
    if (!granted) return;
    setDesktopEnabled(true);
    setDesktop(true);
    showDesktopNotification('客户需求统计', '测试通知：有新的客户需求记录', true);
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => {
          setPerm(desktopPermission());
          setOpen((v) => !v);
        }}
        className={`rounded-lg p-1.5 transition ${
          open ? 'bg-slate-100 text-slate-700' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
        }`}
        title="提醒设置"
        aria-label="提醒设置"
      >
        <svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path
            d="M8 2a4 4 0 0 0-4 4v2.5L2.8 11h10.4L12 8.5V6a4 4 0 0 0-4-4ZM6.6 13a1.5 1.5 0 0 0 2.8 0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="card absolute right-0 top-full z-50 mt-2 w-64 p-3 shadow-lg">
          <div className="mb-2 px-1 text-xs font-medium text-slate-400">提醒设置</div>

          <div className="flex items-center justify-between rounded-lg px-1 py-2">
            <div>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                提示音
                <button
                  type="button"
                  onClick={() => playChime(true)}
                  className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-normal text-slate-500 transition hover:border-brand-300 hover:text-brand-600"
                >
                  试听
                </button>
              </div>
              <div className="text-[11px] text-slate-400">有新增需求时响一声</div>
            </div>
            <Toggle on={sound} onClick={toggleSound} label="提示音" />
          </div>

          <div className="flex items-center justify-between rounded-lg px-1 py-2">
            <div>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                桌面通知
                {desktopSupported() && perm !== 'denied' && (
                  <button
                    type="button"
                    onClick={() => void testDesktop()}
                    className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-normal text-slate-500 transition hover:border-brand-300 hover:text-brand-600"
                  >
                    测试
                  </button>
                )}
              </div>
              <div className="text-[11px] text-slate-400">
                {!desktopSupported()
                  ? '当前浏览器不支持'
                  : perm === 'denied'
                    ? '已被浏览器拦截，需在地址栏左侧手动允许'
                    : '有新需求时弹出系统通知，前台后台都会弹'}
              </div>
            </div>
            <Toggle on={desktop} onClick={() => void toggleDesktop} label="桌面通知" />
          </div>

          <p className="mt-1 border-t border-slate-100 px-1 pt-2 text-[11px] leading-relaxed text-slate-400">
            设置只对当前浏览器生效，换电脑需重新设置。
            <br />
            版本 {__BUILD_TIME__}
          </p>
        </div>
      )}
    </div>
  );
}
