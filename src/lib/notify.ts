const SOUND_KEY = 'xuqiu.sound';
const DESKTOP_KEY = 'xuqiu.desktop';

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'on';
  } catch {
    return fallback;
  }
}

function writeBool(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? 'on' : 'off');
  } catch {
    /* 隐私模式下可能不可写，忽略 */
  }
}

export const soundEnabled = () => readBool(SOUND_KEY, true);
export const setSoundEnabled = (v: boolean) => writeBool(SOUND_KEY, v);

export const desktopEnabled = () => readBool(DESKTOP_KEY, false);
export const setDesktopEnabled = (v: boolean) => writeBool(DESKTOP_KEY, v);

export const desktopSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export const desktopPermission = (): NotificationPermission =>
  desktopSupported() ? Notification.permission : 'denied';

export async function requestDesktopPermission(): Promise<boolean> {
  if (!desktopSupported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

let audioCtx: AudioContext | null = null;

/** 两声短提示音，不依赖音频文件；force 用于试听，忽略总的开关状态 */
export function playChime(force = false) {
  if (!force && !soundEnabled()) return;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();

    const ctx = audioCtx;
    const start = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = start + i * 0.1;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  } catch {
    /* 浏览器可能限制自动播放，静默失败 */
  }
}

/** 页面在后台时才弹系统通知，避免和页面内提醒重复；force 用于手动测试 */
export function showDesktopNotification(title: string, body: string, force = false) {
  if (!desktopSupported()) return;
  if (Notification.permission !== 'granted') return;
  if (!force && (!desktopEnabled() || !document.hidden)) return;
  try {
    new Notification(title, { body, tag: 'xuqiu-record' });
  } catch {
    /* 部分浏览器需要 Service Worker，忽略 */
  }
}
