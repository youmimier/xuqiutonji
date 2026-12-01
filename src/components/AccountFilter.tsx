import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';

export interface AccountOption {
  value: string;
  label: string;
}

/**
 * 客户账号筛选：既能直接从下拉里选，也能输入关键字模糊过滤。
 * value 为空字符串表示「全部」，'__none__' 表示「无账号」。
 */
export default function AccountFilter({
  id,
  value,
  options,
  onChange,
  placeholder = '全部账号',
}: {
  id?: string;
  value: string;
  options: AccountOption[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const display = value === '__none__' ? '无账号' : value;

  // 外部改动（例如点「清除筛选」）时同步输入框显示
  useEffect(() => {
    setQuery(display);
  }, [display]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    // 已经是某个选项的完整名称时展示全部，免得选完列表塌缩
    if (options.some((o) => o.label.toLowerCase() === q)) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    setActive(0);
  }, [query, open]);

  function commit(option: AccountOption) {
    onChange(option.value);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && filtered[active]) {
        e.preventDefault();
        commit(filtered[active]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery(display);
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        className="input pr-8"
        placeholder={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          onChange(e.target.value.trim());
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />

      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
      >
        <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>

      {open && filtered.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filtered.map((o, i) => (
            <li key={o.value || '__all__'} role="option" aria-selected={i === active}>
              <button
                type="button"
                // 用 mousedown 抢在 blur 之前执行，避免点了没反应
                onMouseDown={(e) => {
                  e.preventDefault();
                  commit(o);
                }}
                onMouseEnter={() => setActive(i)}
                className={`block w-full truncate px-3 py-1.5 text-left text-sm transition ${
                  i === active ? 'bg-brand-50 text-brand-700' : 'text-slate-700'
                }`}
              >
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
