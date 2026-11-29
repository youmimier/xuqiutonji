import { useEffect, useState } from 'react';
import { getScreenshotUrl } from '../lib/supabase';

/** 私有 bucket 里的截图，需要换成临时签名地址才能显示 */
export default function Screenshot({
  path,
  className = '',
  alt = '验证截图',
  onClick,
}: {
  path: string;
  className?: string;
  alt?: string;
  onClick?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setUrl(null);
    getScreenshotUrl(path).then((u) => {
      if (alive) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [path]);

  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-slate-100 text-[10px] text-slate-400 ${className}`}>
        加载中
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      className="block overflow-hidden rounded-lg border border-slate-200"
    >
      <img src={url} alt={alt} className={`object-cover ${className}`} />
    </a>
  );
}
