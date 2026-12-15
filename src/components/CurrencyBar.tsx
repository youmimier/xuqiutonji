import { useState } from 'react';
import { useData } from '../lib/store';

export default function CurrencyBar() {
  const { displayCurrency, setDisplayCurrency, usdToCny, setUsdToCny } = useData();
  const [editingRate, setEditingRate] = useState(false);
  const [rateDraft, setRateDraft] = useState(String(usdToCny));

  function commitRate() {
    const n = Number(rateDraft);
    if (Number.isFinite(n) && n > 0.1 && n < 100) {
      setUsdToCny(Math.round(n * 100) / 100);
    } else {
      setRateDraft(String(usdToCny));
    }
    setEditingRate(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs">
        <button
          type="button"
          onClick={() => setDisplayCurrency('CNY')}
          className={`rounded-md px-2.5 py-1 font-medium transition ${
            displayCurrency === 'CNY'
              ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ¥ 人民币折算
        </button>
        <button
          type="button"
          onClick={() => setDisplayCurrency('USD')}
          className={`rounded-md px-2.5 py-1 font-medium transition ${
            displayCurrency === 'USD'
              ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          $ 美元折算
        </button>
      </div>

      {editingRate ? (
        <form
          className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-white px-2 py-1 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            commitRate();
          }}
        >
          <span className="text-slate-400">1 USD =</span>
          <input
            type="number"
            step="0.01"
            min="1"
            max="50"
            value={rateDraft}
            autoFocus
            onChange={(e) => setRateDraft(e.target.value)}
            onBlur={commitRate}
            className="w-14 bg-transparent text-right font-medium text-slate-900 outline-none"
          />
          <span className="text-slate-400">CNY</span>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setRateDraft(String(usdToCny));
            setEditingRate(true);
          }}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-500 transition hover:border-slate-300 hover:text-slate-800"
          title="点击调整折算汇率"
        >
          汇率 1 USD = {usdToCny} CNY
        </button>
      )}
    </div>
  );
}
