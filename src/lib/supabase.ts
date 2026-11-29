import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** 未配置数据库时，App 会展示配置引导页，不会发起任何请求 */
export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(
  url ?? 'https://placeholder.supabase.co',
  anonKey ?? 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

const SIGNED_URL_TTL = 3600;
const signedCache = new Map<string, { url: string; expiresAt: number }>();

/** 截图存放在私有 bucket，按需换取临时签名地址并缓存 */
export async function getScreenshotUrl(path: string): Promise<string | null> {
  const cached = signedCache.get(path);
  if (cached && cached.expiresAt > Date.now()) return cached.url;

  const { data, error } = await supabase.storage
    .from('screenshots')
    .createSignedUrl(path, SIGNED_URL_TTL);

  if (error || !data?.signedUrl) return null;
  signedCache.set(path, {
    url: data.signedUrl,
    expiresAt: Date.now() + (SIGNED_URL_TTL - 120) * 1000,
  });
  return data.signedUrl;
}

export async function uploadScreenshot(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('screenshots').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });
  if (error) throw error;
  return path;
}

export function todayISO(): string {
  const d = new Date();
  const tz = new Date(d.getTime() + 8 * 3600 * 1000); // 统一按北京时间取日期
  return tz.toISOString().slice(0, 10);
}
