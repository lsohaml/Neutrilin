import { useState } from 'react';
import { Plus, Search, Sparkles, Utensils } from 'lucide-react';
import { api } from '../api';

export default function AddFoodForm({ onAdded }) {
  const [entryMode, setEntryMode] = useState('estimate');
  const [food, setFood] = useState('');
  const [quantity, setQuantity] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [estimate, setEstimate] = useState(null);
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function lookup(event) {
    event.preventDefault();
    if (!food.trim() || !quantity.trim()) return;
    setBusy(true);
    setError('');
    setEstimate(null);
    try {
      const result = await api('/foods/estimate', {
        method: 'POST',
        body: JSON.stringify({ food: food.trim(), quantity: quantity.trim() }),
      });
      setEstimate(result);
      setSelected(0);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addEstimated() {
    const option = estimate?.options[selected];
    if (!option) return;
    setBusy(true);
    setError('');
    try {
      await api('/logs', {
        method: 'POST',
        body: JSON.stringify({
          name: `${quantity.trim()} ${option.name}`,
          calories: option.calories,
        }),
      });
      setFood('');
      setQuantity('');
      setEstimate(null);
      onAdded?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addManual(event) {
    event.preventDefault();
    const trimmedName = manualName.trim();
    const calories = Number(manualCalories);
    if (!trimmedName) {
      setError('Enter a meal or food name.');
      return;
    }
    if (!Number.isInteger(calories) || calories < 0 || calories > 10000) {
      setError('Enter whole calories between 0 and 10,000.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/logs', {
        method: 'POST',
        body: JSON.stringify({ name: trimmedName, calories }),
      });
      setManualName('');
      setManualCalories('');
      onAdded?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white p-6 md:p-7 rounded-3xl border border-slate-100 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
        <div className="flex items-start gap-3">
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700">
            <Utensils size={21} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900">Log what you ate</h3>
            <p className="text-sm text-slate-500 mt-1">
              Estimate portions with USDA lookup or enter calories directly.
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-slate-100 self-start">
          <button
            type="button"
            onClick={() => {
              setEntryMode('estimate');
              setError('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
              entryMode === 'estimate' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Sparkles size={14} />
            AI + USDA
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryMode('manual');
              setError('');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              entryMode === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Manual entry
          </button>
        </div>
      </div>

      {entryMode === 'estimate' ? (
        <form onSubmit={lookup} className="grid md:grid-cols-[1fr_180px_auto] gap-3">
          <label className="text-xs font-bold text-slate-500">
            FOOD
            <input
              value={food}
              onChange={(e) => setFood(e.target.value)}
              placeholder="e.g. cooked white rice"
              className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900"
              maxLength={140}
            />
          </label>
          <label className="text-xs font-bold text-slate-500">
            QUANTITY
            <input
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 1 cup"
              className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900"
              maxLength={80}
            />
          </label>
          <button
            type="submit"
            disabled={busy || !food.trim() || !quantity.trim()}
            className="self-end bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
          >
            <Search size={18} />
            {busy ? 'Working…' : 'Estimate calories'}
          </button>
        </form>
      ) : (
        <form onSubmit={addManual} className="grid md:grid-cols-[1fr_180px_auto] gap-3">
          <label className="text-xs font-bold text-slate-500">
            MEAL OR FOOD
            <input
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="e.g. Greek yogurt with berries"
              className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900"
              maxLength={140}
            />
          </label>
          <label className="text-xs font-bold text-slate-500">
            CALORIES (KCAL)
            <input
              value={manualCalories}
              onChange={(e) => setManualCalories(e.target.value)}
              type="number"
              min={0}
              max={10000}
              step={1}
              placeholder="e.g. 240"
              className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900"
            />
          </label>
          <button
            type="submit"
            disabled={busy || !manualName.trim() || manualCalories === ''}
            className="self-end bg-slate-900 hover:bg-slate-800 text-white px-5 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
          >
            <Plus size={18} />
            {busy ? 'Saving…' : 'Add to log'}
          </button>
        </form>
      )}

      {estimate && entryMode === 'estimate' && (
        <div className="mt-5 p-4 md:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
            <div>
              <p className="font-bold text-emerald-950">Estimated portion: {estimate.portionGrams} g</p>
              <p className="text-xs text-emerald-800 mt-1">
                Choose the closest match from {estimate.source}. Portion size and food match are estimates.
              </p>
            </div>
            <span className="text-xs font-semibold text-emerald-800">Review before logging</span>
          </div>

          <div className="mt-3 grid gap-2">
            {estimate.options.map((option, index) => (
              <label
                key={option.fdcId}
                className={`flex items-center justify-between gap-4 p-3 rounded-xl border cursor-pointer ${
                  selected === index ? 'bg-white border-emerald-400' : 'bg-white/60 border-emerald-100'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <input
                    type="radio"
                    name="food-match"
                    checked={selected === index}
                    onChange={() => setSelected(index)}
                    className="accent-emerald-600"
                  />
                  <span className="text-sm text-slate-700 truncate">
                    {option.name}
                    <span className="block text-xs text-slate-400">{option.dataType}</span>
                  </span>
                </span>
                <b className="shrink-0 text-slate-900">{option.calories} kcal</b>
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={addEstimated}
            disabled={busy}
            className="mt-4 bg-slate-900 hover:bg-slate-800 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <Plus size={18} />
            {busy ? 'Saving…' : 'Add selected estimate to log'}
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-100 text-sm text-red-700">
          <span>{error}</span>
          {entryMode === 'estimate' && error.toLowerCase().includes('gemini_api_key') && (
            <button
              type="button"
              onClick={() => {
                setEntryMode('manual');
                setError('');
              }}
              className="ml-2 font-bold underline"
            >
              Switch to manual entry
            </button>
          )}
        </div>
      )}
    </section>
  );
}
